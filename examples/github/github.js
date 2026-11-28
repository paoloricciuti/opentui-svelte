// A tiny GitHub client: repository info, the whole file tree (in one request) and file contents, all at the
// commit the default branch pointed to when the repository was opened, and the open issues and pull requests
// with their comments.
// Unauthenticated requests are limited to 60 an hour; set GITHUB_TOKEN to raise the limit.

const API = 'https://api.github.com';

/**
 * @typedef {{
 *   full_name: string;
 *   description: string | null;
 *   default_branch: string;
 *   stargazers_count: number;
 *   forks_count: number;
 *   open_issues_count: number;
 *   language: string | null;
 *   license: { spdx_id: string } | null;
 *   html_url: string;
 *   has_issues: boolean;
 * }} RepoInfo
 *
 * An issue or a pull request
 * @typedef {{
 *   number: number;
 *   title: string;
 *   state: 'open' | 'closed' | 'merged';
 *   draft: boolean;
 *   author: string;
 *   created_at: string;
 *   body: string;
 *   labels: Array<{ name: string; color: string }>;
 *   comments: number | null;
 *   url: string;
 *   pull: { head: string; base: string } | null;
 * }} Item
 *
 * The latest open issues or pull requests
 * @typedef {{ items: Item[]; more: boolean }} ItemPage
 *
 * @typedef {{ id: number; author: string; created_at: string; body: string }} Comment
 *
 * @typedef {{
 *   name: string;
 *   path: string;
 *   type: 'dir' | 'file';
 *   size: number;
 *   parent: TreeNode | null;
 *   children: TreeNode[];
 * }} TreeNode
 */

/**
 * Accepts `owner/repo`, `github.com/owner/repo` and full GitHub URLs (with or without `.git`, or a path after the repo)
 * @param {string} input
 * @returns {{ owner: string; name: string } | null}
 */
export function parse_repo(input) {
	var match = /^(?:(?:https?:\/\/)?(?:www\.)?github\.com\/)?([\w.-]+)\/([\w.-]+?)(?:\.git)?(?:[/#?].*)?$/.exec(
		input.trim()
	);
	return match ? { owner: match[1], name: match[2] } : null;
}

/**
 * @param {Record<string, string>} headers
 */
function with_token(headers) {
	if (process.env.GITHUB_TOKEN) headers.Authorization = `Bearer ${process.env.GITHUB_TOKEN}`;
	return headers;
}

/**
 * @param {string} path
 * @param {{ accept?: 'json' | 'raw' | 'sha'; optional?: boolean; signal?: AbortSignal }} [options]
 */
async function request(path, { accept = 'json', optional = false, signal } = {}) {
	var headers = with_token({
		Accept: accept === 'json' ? 'application/vnd.github+json' : `application/vnd.github.${accept}`,
		'User-Agent': 'opentui-svelte-example'
	});

	var response = await fetch(API + path, { headers, signal });

	if (response.status === 404) {
		if (optional) return null;
		throw new Error('Repository not found (private repositories need GITHUB_TOKEN)');
	}
	if (response.status === 403 || response.status === 429) {
		throw new Error('GitHub rate limit exceeded. Set GITHUB_TOKEN to raise it');
	}
	if (!response.ok) throw new Error(`GitHub responded with ${response.status} ${response.statusText}`);

	return accept === 'json' ? response.json() : response.text();
}

/**
 * @param {Array<{ path: string; type: string; size?: number }>} entries
 * @returns {TreeNode}
 */
function build_tree(entries) {
	/** @type {TreeNode} */
	var root = { name: '', path: '', type: 'dir', size: 0, parent: null, children: [] };
	/** @type {Map<string, TreeNode>} */
	var dirs = new Map([['', root]]);

	for (var entry of entries) {
		if (entry.type !== 'blob' && entry.type !== 'tree') continue;

		var slash = entry.path.lastIndexOf('/');
		var parent = dirs.get(slash === -1 ? '' : entry.path.slice(0, slash));
		if (!parent) continue;

		/** @type {TreeNode} */
		var node = {
			name: entry.path.slice(slash + 1),
			path: entry.path,
			type: entry.type === 'tree' ? 'dir' : 'file',
			size: entry.size ?? 0,
			parent,
			children: []
		};

		parent.children.push(node);
		if (node.type === 'dir') dirs.set(node.path, node);
	}

	for (var dir of dirs.values()) {
		dir.children.sort((a, b) =>
			a.type === b.type ? a.name.localeCompare(b.name) : a.type === 'dir' ? -1 : 1
		);
	}

	return root;
}

/** How many issues or pull requests are listed (the most GitHub returns in one request) */
const PAGE_SIZE = 100;

/**
 * Bodies often contain the HTML comments of issue templates, which would be shown as is
 * @param {string | null} body
 */
function clean(body) {
	return (body ?? '').replace(/\r\n/g, '\n').replace(/<!--[\s\S]*?-->/g, '').trim();
}

/**
 * An issue (from `/issues`) or a pull request (from `/pulls`)
 * @param {any} raw
 * @returns {Item}
 */
function to_item(raw) {
	return {
		number: raw.number,
		title: raw.title,
		state: raw.merged_at ? 'merged' : raw.state,
		draft: raw.draft ?? false,
		author: raw.user?.login ?? 'ghost',
		created_at: raw.created_at,
		body: clean(raw.body),
		labels: raw.labels.map((/** @type {any} */ label) => ({ name: label.name, color: label.color })),
		// `/pulls` doesn't include the number of comments
		comments: typeof raw.comments === 'number' ? raw.comments : null,
		url: raw.html_url,
		pull: raw.head ? { head: raw.head.label, base: raw.base.ref } : null
	};
}

export class Repository {
	/**
	 * The contents of the files that were loaded, by path
	 * @type {Map<string, string>}
	 */
	#files = new Map();

	/**
	 * The comments of the issues and pull requests that were opened, by number
	 * @type {Map<number, Comment[]>}
	 */
	#comments = new Map();

	/**
	 * @param {RepoInfo} info
	 * @param {string} sha the commit the tree is from, so that files are read from it even if the branch moves
	 * @param {TreeNode} root
	 * @param {boolean} truncated whether GitHub returned only part of the tree (very large repositories)
	 * @param {string | null} readme
	 */
	constructor(info, sha, root, truncated, readme) {
		this.info = info;
		this.sha = sha;
		this.root = root;
		this.truncated = truncated;
		this.readme = readme;
	}

	/**
	 * @param {string} owner
	 * @param {string} name
	 * @param {AbortSignal} [signal] cancels the requests, e.g. when another repository is opened
	 */
	static async load(owner, name, signal) {
		var repo = `/repos/${encodeURIComponent(owner)}/${encodeURIComponent(name)}`;
		/** @type {RepoInfo} */
		var info = await request(repo, { signal });

		// the commit of the default branch, so that the tree, the README and the files all come from the same one
		/** @type {string} */
		var sha = (
			await request(`${repo}/commits/${encodeURIComponent(info.default_branch)}`, { accept: 'sha', signal })
		).trim();

		var [tree, readme] = await Promise.all([
			request(`${repo}/git/trees/${sha}?recursive=1`, { signal }),
			request(`${repo}/readme?ref=${sha}`, { accept: 'raw', optional: true, signal })
		]);

		return new Repository(info, sha, build_tree(tree.tree), tree.truncated, readme);
	}

	/**
	 * The contents of a file, from raw.githubusercontent.com (which doesn't count towards the API rate limit),
	 * at the commit of the tree
	 * @param {TreeNode} file
	 * @param {AbortSignal} [signal] cancels the request, e.g. when another file is opened
	 */
	async content(file, signal) {
		var cached = this.#files.get(file.path);
		if (cached !== undefined) return cached;

		var url = `https://raw.githubusercontent.com/${this.info.full_name}/${this.sha}/${file.path
			.split('/')
			.map(encodeURIComponent)
			.join('/')}`;

		// with a token, private repositories work too
		var response = await fetch(url, { headers: with_token({}), signal });
		if (!response.ok) throw new Error(`Couldn't load ${file.path} (${response.status})`);

		// only contents that loaded are cached, so that failed (or cancelled) requests are retried
		var content = await response.text();
		this.#files.set(file.path, content);
		return content;
	}

	get #api() {
		return `/repos/${this.info.full_name}`;
	}

	/**
	 * The latest open issues. GitHub lists pull requests as issues too, so they're filtered out
	 * @param {AbortSignal} [signal]
	 * @returns {Promise<ItemPage>}
	 */
	async issues(signal) {
		if (!this.info.has_issues) return { items: [], more: false };

		/** @type {any[]} */
		var raw = await request(`${this.#api}/issues?state=open&per_page=${PAGE_SIZE}`, { signal });
		return {
			items: raw.filter((issue) => !issue.pull_request).map(to_item),
			more: raw.length === PAGE_SIZE
		};
	}

	/**
	 * The latest open pull requests
	 * @param {AbortSignal} [signal]
	 * @returns {Promise<ItemPage>}
	 */
	async pulls(signal) {
		/** @type {any[]} */
		var raw = await request(`${this.#api}/pulls?state=open&per_page=${PAGE_SIZE}`, { signal });
		return { items: raw.map(to_item), more: raw.length === PAGE_SIZE };
	}

	/**
	 * The comments of an issue or a pull request (the conversation, not the reviews of the code), oldest first
	 * @param {Item} item
	 * @param {AbortSignal} [signal]
	 * @returns {Promise<Comment[]>}
	 */
	async comments(item, signal) {
		if (item.comments === 0) return [];

		var cached = this.#comments.get(item.number);
		if (cached) return cached;

		/** @type {any[] | null} */
		var raw = await request(`${this.#api}/issues/${item.number}/comments?per_page=${PAGE_SIZE}`, {
			optional: true,
			signal
		});

		/** @type {Comment[]} */
		var comments = (raw ?? []).map((comment) => ({
			id: comment.id,
			author: comment.user?.login ?? 'ghost',
			created_at: comment.created_at,
			body: clean(comment.body)
		}));

		this.#comments.set(item.number, comments);
		return comments;
	}
}

/**
 * @param {string} date an ISO date
 */
export function format_ago(date) {
	var seconds = (Date.now() - new Date(date).getTime()) / 1000;

	/** @type {Array<[unit: string, seconds: number]>} */
	var units = [
		['y', 365 * 24 * 60 * 60],
		['mo', 30 * 24 * 60 * 60],
		['d', 24 * 60 * 60],
		['h', 60 * 60],
		['m', 60]
	];

	for (var [unit, size] of units) {
		if (seconds >= size) return `${Math.floor(seconds / size)}${unit} ago`;
	}
	return 'just now';
}

/**
 * @param {number} bytes
 */
export function format_size(bytes) {
	if (bytes < 1024) return `${bytes} B`;
	if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
	return `${(bytes / 1024 / 1024).toFixed(1)} MB`;
}

/**
 * @param {number} count
 */
export function format_count(count) {
	return count >= 1000 ? `${(count / 1000).toFixed(count >= 10_000 ? 0 : 1)}k` : String(count);
}
