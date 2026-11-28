import {test} from "node:test"
import assert from "node:assert"
import {EditorState} from "@codemirror/state"
import {CompletionContext, type CompletionResult} from "@codemirror/autocomplete"
import {ensureSyntaxTree, foldable, getIndentation, indentUnit} from "@codemirror/language"
import {highlightTree, tagHighlighter, tags as t} from "@lezer/highlight"
import {arm64Assembly, arm64AssemblyLanguage, arm64Completion} from "../dist/index.js"

// The parser only works for a short time in EditorState.create, so under load
// a test could see half a tree. The helper finishes the parse first.
function stateOf(doc: string): EditorState {
  const s = EditorState.create({doc, extensions: [arm64Assembly(), indentUnit.of("        ")]})
  ensureSyntaxTree(s, doc.length, 5000)
  return s.update({}).state
}

// `|` marks the cursor.
function complete(doc: string, explicit = false): string[] {
  const pos = doc.indexOf("|")
  const s = stateOf(doc.slice(0, pos) + doc.slice(pos + 1))
  const result = arm64Completion(new CompletionContext(s, pos, explicit)) as CompletionResult | null
  return result ? result.options.map((o) => o.label) : []
}

const program = `.equ SIZE, 8

.data
msg: .asciz "hi"
count .req x19

.macro LOAD reg, label
        adrp \\reg, \\label
        add \\reg, \\reg, :lo12:\\label
.endm

.text
.globl first
first:
        mov x9, #3
1:
        subs x9, x9, #1
        b.ne 1b
.Ldone:
        ret

second:
        ret
`

test("a statement offers mnemonics, directives, macros and snippets", () => {
  const options = complete(program.replace("        subs x9, x9, #1", "        mo|"))
  for (const label of ["mov", "movk", "b.eq", "ldp", ".globl", ".asciz", "LOAD", "function", "loop", "cmp"]) {
    assert.ok(options.includes(label), `missing ${label}`)
  }
  assert.ok(!options.includes("x0"), "offered a register as a statement")
})

test("typing b. offers the conditional branches", () => {
  const options = complete("        b.|")
  assert.ok(options.includes("b.eq"))
  assert.ok(options.includes("b.ge"))
})

test("an operand offers registers, shifts and declared names", () => {
  const options = complete(program.replace("        subs x9, x9, #1", "        mov x0, m|"))
  for (const label of ["x0", "w30", "xzr", "sp", "v0", "lsl", "uxtw", "eq", "msg", "count", "SIZE", "first", "second", ".Ldone"]) {
    assert.ok(options.includes(label), `missing ${label}`)
  }
  assert.ok(!options.includes("mov"), "offered a mnemonic as an operand")
  assert.ok(!options.includes("LOAD"), "offered a macro as an operand")
  assert.ok(!options.includes("label"), "offered a macro parameter outside the macro")
})

test("a numeric label is offered backwards below it and forwards above it", () => {
  const below = complete(program.replace("        b.ne 1b", "        b.ne |"), true)
  assert.ok(below.includes("1b"))
  assert.ok(!below.includes("1f"))
  const above = complete(program.replace("        mov x9, #3", "        b |"), true)
  assert.ok(above.includes("1f"))
  assert.ok(!above.includes("1b"))
})

test("an immediate offers the constants", () => {
  assert.deepStrictEqual(complete(program.replace("        mov x9, #3", "        mov x9, #S|")), ["SIZE"])
})

test("a macro's parameters are offered after a backslash inside it", () => {
  const inside = complete(program.replace("        adrp \\reg, \\label", "        adrp \\r|"))
  assert.deepStrictEqual(inside.sort(), ["label", "reg"])
  assert.deepStrictEqual(complete(program.replace("        ret\n\nsecond", "        adrp \\r|\n\nsecond")), [])
})

test("between colons, the relocations are offered", () => {
  const options = complete("        add x0, x0, :l|")
  assert.ok(options.includes("lo12"))
  assert.ok(!options.includes("x0"))
})

test("after .section, the section names are offered", () => {
  assert.deepStrictEqual(complete(".section .|").slice(0, 4), [".text", ".data", ".bss", ".rodata"])
})

test("nothing is offered in comments, strings or a new name", () => {
  assert.deepStrictEqual(complete("        mov x0, #1 // mo|"), [])
  assert.deepStrictEqual(complete("        mov x0, #1 /* mo| */"), [])
  assert.deepStrictEqual(complete('msg: .asciz "mo|"'), [])
  assert.deepStrictEqual(complete(".equ SI|"), [])
  assert.deepStrictEqual(complete(".macro LO|"), [])
})

test("a macro body and a function body fold", () => {
  const s = stateOf(program)
  const macro = s.doc.line(7)
  const range = foldable(s, macro.from, macro.to)
  assert.ok(range, "the macro does not fold")
  assert.strictEqual(s.doc.lineAt(range!.to).number, 9)

  const first = s.doc.line(14)
  assert.strictEqual(first.text, "first:")
  const body = foldable(s, first.from, first.to)
  assert.ok(body, "the function does not fold")
  assert.strictEqual(s.doc.lineAt(body!.to).number, 20)
})

function indentAfter(doc: string): number | null {
  const s = stateOf(doc + "\n")
  return getIndentation(s, s.doc.length)
}

test("instructions indent under a label, and labels stay at the margin", () => {
  assert.strictEqual(indentAfter(".text"), 0)
  assert.strictEqual(indentAfter("main:"), 8)
  assert.strictEqual(indentAfter("main:\n        mov x0, #1 // one"), 8)
  assert.strictEqual(indentAfter(".macro m a"), 8)
  const s = stateOf("main:\n        mov x0, #1\n1:")
  assert.strictEqual(getIndentation(s, s.doc.line(3).from), 0)
  const m = stateOf(".macro m a\n        nop\n.endm")
  assert.strictEqual(getIndentation(m, m.doc.line(3).from), 0)
})

test("the comment toggle uses //", () => {
  const s = stateOf("        ret\n")
  const tokens = s.languageDataAt<{line?: string}>("commentTokens", 0)
  assert.strictEqual(tokens[0].line, "//")
})

const probe = tagHighlighter([
  {tag: t.keyword, class: "keyword"},
  {tag: t.meta, class: "meta"},
  {tag: t.definition(t.labelName), class: "label"},
  {tag: t.special(t.variableName), class: "register"},
  {tag: t.variableName, class: "variableName"},
  {tag: t.typeName, class: "keyword2"},
  {tag: t.number, class: "number"},
  {tag: t.string, class: "string"},
  {tag: t.lineComment, class: "comment"}
])

function classOf(code: string, text: string): string {
  const tree = arm64AssemblyLanguage.parser.parse(code)
  let found = ""
  highlightTree(tree, probe, (from, to, classes) => {
    if (!found && code.slice(from, to) == text) found = classes
  })
  return found
}

test("AArch64 is highlighted by what each word is", () => {
  assert.strictEqual(classOf("        b.eq 1f\n", "b.eq"), "keyword")
  assert.strictEqual(classOf("        b.eq 1f\n", "1f"), "variableName")
  assert.strictEqual(classOf("        ldr x0, [x1, x2, lsl #3]\n", "lsl"), "keyword2")
  assert.strictEqual(classOf("        ldr x0, [x1, x2, lsl #3]\n", "x2"), "register")
  assert.strictEqual(classOf("        ldr x0, [x1, x2, lsl #3]\n", "3"), "number")
  assert.strictEqual(classOf("        movi v0.16b, #0\n", "v0.16b"), "register")
  assert.strictEqual(classOf(".globl main\n", ".globl"), "meta")
  assert.strictEqual(classOf("main:\n", "main:"), "label")
  assert.strictEqual(classOf("        mov x0, a // one\n", "a"), "variableName")
  assert.strictEqual(classOf("        mov x0, a // one\n", "// one"), "comment")
})
