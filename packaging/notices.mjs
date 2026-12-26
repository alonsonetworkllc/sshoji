// Writes the licenses of the code inside the app to src-tauri/target/third-party-notices.txt.
// `pnpm build` runs it. `pnpm setup:notices` installs the cargo-about it needs.
import { execFileSync } from 'node:child_process';
import { mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';

const root = join(import.meta.dirname, '..');
const run = (command, ...args) =>
    execFileSync(command, args, { cwd: root, encoding: 'utf8', maxBuffer: 1e8, stdio: ['ignore', 'pipe', 'inherit'] });

const rust = JSON.parse(
    run('cargo', 'about', 'generate', '--format', 'json', '--locked', '--fail', '--config', 'packaging/about.toml', '--manifest-path', 'src-tauri/Cargo.toml'),
);
const web = Object.values(JSON.parse(run('pnpm', '--filter', './frontend', 'licenses', 'list', '--prod', '--json'))).flat();

// C code that crates carry with them. cargo-about only reports the license of the crate around it.
const bundled = {
    OpenSSL: ['openssl-src', 'openssl/LICENSE.txt'],
    libssh2: ['libssh2-sys', 'libssh2/COPYING'],
    zlib: ['libz-sys', 'src/zlib/LICENSE'],
};
const native = Object.entries(bundled).map(([name, [crate, file]]) => {
    const { package: found } = rust.crates.find((item) => item.package.name === crate);
    return [name, readFileSync(join(dirname(found.manifest_path), file), 'utf8')];
});

// The Rust toolchain ships its own notices as a web page.
const library = readFileSync(join(run('rustc', '--print', 'sysroot').trim(), 'share/doc/rust/COPYRIGHT-library.html'), 'utf8')
    .replace(/<(style|title)[^]*?<\/\1>|<[^>]*>/g, '')
    .replace(/&#(\d+);/g, (_, code) => String.fromCodePoint(code))
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&amp;/g, '&');

const sections = [
    ...native,
    ['SQLite', 'SQLite is in the public domain. See https://sqlite.org/copyright.html'],
    ['Rust standard library', library],
    ...rust.licenses.map(({ name, text, used_by: users }) => [
        // Some license texts have no copyright line, so name the authors.
        `${name}\n\n${users.map(({ crate }) => [`${crate.name} ${crate.version}`, ...crate.authors].join(', ')).join('\n')}`,
        text,
    ]),
    ...web.map(({ name, versions, license, paths, homepage }) => {
        const files = paths.flatMap((path) =>
            readdirSync(path)
                .filter((file) => /^(licen[cs]e|copying|notice)/i.test(file))
                .map((file) => readFileSync(join(path, file), 'utf8')),
        );
        if (!files.length) throw new Error(`${name} has no license file`);
        return [`${name} ${versions.join(', ')} (${license})${homepage ? `\n${homepage}` : ''}`, [...new Set(files)].join('\n\n')];
    }),
];

const line = '='.repeat(80);
const output = join(root, 'src-tauri/target/third-party-notices.txt');
mkdirSync(dirname(output), { recursive: true });
writeFileSync(
    output,
    `This app includes the software below. Each part keeps its own license.\nThe source of each Rust crate is at https://crates.io/crates/NAME/VERSION.\n\n${sections
        .map(([title, text]) => `${line}\n${title}\n${line}\n\n${text.trim()}\n`)
        .join('\n')}`,
);
