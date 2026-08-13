// Parses a directory of assembly files and counts two things: the error nodes
// the grammar leaves behind, and the share of each file it puts a colour on.
// Both matter, and neither alone says whether a grammar is any good. A tree
// with no errors that colours a third of the file is worse to look at than a
// tokenizer that colours all of it, and a grammar that colours everything by
// reading the file as one long string is worse than both.
//
//   node test/corpus.ts path/to/assembly/files [.s .asm ...]
//
// No corpus ships with the package, and no corpus could: assembly is a dozen
// languages that share a shape, so a corpus of one assembler's files says
// nothing about the next one's. Ours is the 1966 assembly snippets of the
// language-guessing corpus behind codincod.com, drawn from Rosetta Code, which
// carry 8080, NASM, FASM, MASM, gas in both syntaxes, 68000, ARM, 6502, MIPS,
// PDP-8 and IBM 360. Point the script at your own.
//
// Files are grouped by their parent directory, so a directory that drags the
// total down says so by name.

import {assemblyLanguage} from "../dist/index.js"
import {classHighlighter, highlightTree} from "@lezer/highlight"
import {readdirSync, readFileSync, statSync} from "fs"
import {basename, dirname, extname, join} from "path"

const root = process.argv[2]
if (!root) {
  console.error("usage: node test/corpus.ts <directory of assembly files> [extensions]")
  process.exit(1)
}

const extensions = new Set(
  process.argv.length > 3 ? process.argv.slice(3) : [".s", ".S", ".asm", ".ASM", ".inc", ".nasm"]
)

function assemblyFiles(dir: string): string[] {
  return readdirSync(dir).flatMap(entry => {
    const path = join(dir, entry)
    if (statSync(path).isDirectory()) return assemblyFiles(path)
    return extensions.has(extname(entry)) ? [path] : []
  })
}

interface Failure {
  file: string
  errors: number
  line: number
  text: string
}

function nonWhitespace(text: string): number {
  return text.replace(/\s/g, "").length
}

const files = assemblyFiles(root)
const failures: Failure[] = []
const groups = new Map<string, {files: number; clean: number}>()
let totalErrors = 0,
  totalChars = 0,
  taggedChars = 0,
  clean = 0

const started = Date.now()

for (const file of files) {
  const source = readFileSync(file, "utf8")
  const tree = assemblyLanguage.parser.parse(source)

  totalChars += nonWhitespace(source)
  highlightTree(tree, classHighlighter, (from, to) => {
    taggedChars += nonWhitespace(source.slice(from, to))
  })

  let errors = 0,
    firstAt = -1
  tree.iterate({
    enter(node) {
      if (node.type.isError) {
        errors++
        if (firstAt < 0) firstAt = node.from
      }
    }
  })
  totalErrors += errors

  const key = basename(dirname(file))
  const group = groups.get(key) ?? {files: 0, clean: 0}
  group.files++
  groups.set(key, group)

  if (!errors) {
    clean++
    group.clean++
  } else {
    const lineStart = source.lastIndexOf("\n", firstAt) + 1
    let lineEnd = source.indexOf("\n", firstAt)
    if (lineEnd < 0) lineEnd = source.length
    failures.push({
      file,
      errors,
      line: source.slice(0, firstAt).split("\n").length,
      text: source.slice(lineStart, lineEnd).trim().slice(0, 100)
    })
  }
}

const share = (part: number, whole: number) => (whole ? ((100 * part) / whole).toFixed(2) : "0.00")

console.log(`${files.length} files, ${Date.now() - started}ms`)
console.log(`${clean} clean (${share(clean, files.length)}%), ${totalErrors} error nodes`)
console.log(`${share(taggedChars, totalChars)}% of non-whitespace characters carry a tag`)

if (failures.length) {
  console.log("\nworst first:")
  for (const failure of failures.sort((a, b) => b.errors - a.errors).slice(0, 40)) {
    console.log(`  ${failure.file}:${failure.line} (${failure.errors}) ${failure.text}`)
  }
}

const dragging = [...groups]
  .filter(([, group]) => group.clean < group.files)
  .sort((a, b) => a[1].clean / a[1].files - b[1].clean / b[1].files)
  .slice(0, 20)

if (dragging.length) {
  console.log("\nby directory:")
  for (const [name, group] of dragging) {
    console.log(`  ${share(group.clean, group.files)}%  ${name} (${group.files})`)
  }
}
