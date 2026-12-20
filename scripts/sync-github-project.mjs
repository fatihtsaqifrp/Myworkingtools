import { execFileSync } from 'node:child_process';

const owner = 'fatihtsaqifrp';
const repo = owner + '/Myworkingtools';
const title = 'Myworkingtools · Roadmap';
const base = 'https://github.com/' + repo;
const gh = (...args) => execFileSync('gh', args, {
  encoding: 'utf8', stdio: ['ignore', 'pipe', 'inherit'],
}).trim();
const project = (command, ...args) => gh('project', command, '--owner', owner, ...args);
const query = `query {
  viewer { login }
  repository(owner:"${owner}", name:"Myworkingtools") {
    isPrivate
    projectsV2(first:100) { nodes { title number url closed } pageInfo { hasNextPage } }
  }
}`;
const { viewer, repository } = JSON.parse(gh('api', 'graphql', '-f', 'query=' + query)).data;
if (viewer.login !== owner || repository.isPrivate || repository.projectsV2.pageInfo.hasNextPage) {
  throw new Error('Periksa akun pemilik, visibilitas repo dan daftar proyek sebelum sinkronisasi.');
}
const matches = repository.projectsV2.nodes.filter(p => p.title === title);
if (matches.length > 1 || matches[0]?.closed) throw new Error('Periksa proyek ganda atau tertutup.');
let board = matches[0];
if (!board) {
  board = JSON.parse(project('create', '--title', title, '--format', 'json'));
  const number = String(board.number);
  project('link', number, '--repo', repo);
  // Never change the visibility of an existing project.
  project('edit', number, '--visibility', 'PUBLIC',
    '--description', 'Perkembangan fitur, pengujian, dan dokumentasi fatihworkingtools.',
    '--readme', `[Panduan roadmap](${base}/wiki/Roadmap) · [Milestones](${base}/milestones) · [Diskusi](${base}/discussions)`);
}
const number = String(board.number);
const { items, totalCount } = JSON.parse(project('item-list', number, '--limit', '100', '--format', 'json'));
if (totalCount > items.length) throw new Error('Daftar item proyek tidak lengkap.');
const existing = new Set(items.map(item => item.content?.url));
for (const issue of [1, 2, 3, 4, 5, 6]) {
  const url = base + '/issues/' + issue;
  if (!existing.has(url)) project('item-add', number, '--url', url);
}
console.log(board.url);
