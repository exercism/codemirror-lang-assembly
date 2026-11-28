import {test} from "node:test"
import assert from "node:assert"
import {EditorState} from "@codemirror/state"
import {CompletionContext, type CompletionResult} from "@codemirror/autocomplete"
import {ensureSyntaxTree, foldable, getIndentation, indentUnit} from "@codemirror/language"
import {highlightTree, tagHighlighter, tags as t} from "@lezer/highlight"
import {mipsAssembly, mipsAssemblyLanguage, mipsCompletion} from "../dist/index.js"

// The parser only works for a short time in EditorState.create, so under load
// a test could see half a tree. The helper finishes the parse first.
function stateOf(doc: string): EditorState {
  const s = EditorState.create({doc, extensions: [mipsAssembly(), indentUnit.of("        ")]})
  ensureSyntaxTree(s, doc.length, 5000)
  return s.update({}).state
}

// `|` marks the cursor.
function complete(doc: string, explicit = false): string[] {
  const pos = doc.indexOf("|")
  const s = stateOf(doc.slice(0, pos) + doc.slice(pos + 1))
  const result = mipsCompletion(new CompletionContext(s, pos, explicit)) as CompletionResult | null
  return result ? result.options.map((o) => o.label) : []
}

const program = `.eqv PRINT_INT 1

.data
msg: .asciiz "hi"
table: .word 1, 2, 3

.macro incr(%offset, %by)
        lw $t0, %offset($a0)
        addi $t0, $t0, %by
.end_macro

.text
.globl first
first:
        li $t9, 3
loop:
        subi $t9, $t9, 1
        bnez $t9, loop
        jr $ra

second:
        jr $ra
`

test("a statement offers instructions, pseudo-instructions, directives, macros and snippets", () => {
  const options = complete(program.replace("        subi $t9, $t9, 1", "        l|"))
  for (const label of ["lw", "li", "la", "move", "blt", "syscall", "mfhi", "add.s", ".word", ".asciiz", ".eqv", "incr", "function", "loop", "if", "print_string", "exit"]) {
    assert.ok(options.includes(label), `missing ${label}`)
  }
  assert.ok(!options.includes("$t0"), "offered a register as a statement")
})

test("an operand offers registers and declared names", () => {
  const options = complete(program.replace("        subi $t9, $t9, 1", "        la $t0, m|"))
  for (const label of ["$t0", "$a0", "$v0", "$zero", "$sp", "$ra", "$31", "$f12", "msg", "table", "PRINT_INT", "first", "second", "loop"]) {
    assert.ok(options.includes(label), `missing ${label}`)
  }
  assert.ok(!options.includes("lw"), "offered a mnemonic as an operand")
  assert.ok(!options.includes("incr"), "offered a macro as an operand")
  assert.ok(!options.includes("%by"), "offered a macro parameter outside the macro")
})

test("typing a dollar offers the registers", () => {
  const options = complete("        move $|")
  assert.ok(options.includes("$t0"))
  assert.ok(options.includes("$zero"))
})

test("an .eqv constant is a constant and a .data label a variable", () => {
  const s = stateOf(program.replace("        subi $t9, $t9, 1", "        li $v0, P"))
  const pos = program.indexOf("        subi") + "        li $v0, P".length
  const result = mipsCompletion(new CompletionContext(s, pos, false)) as CompletionResult
  const byLabel = new Map(result.options.map((o) => [o.label, o.type]))
  assert.strictEqual(byLabel.get("PRINT_INT"), "constant")
  assert.strictEqual(byLabel.get("msg"), "variable")
  assert.strictEqual(byLabel.get("first"), "function")
})

test("a macro's parameters are offered after a percent inside it", () => {
  const inside = complete(program.replace("        addi $t0, $t0, %by", "        addi $t0, $t0, %|"), true)
  assert.deepStrictEqual(inside.sort(), ["%by", "%offset"])
  assert.ok(!complete(program.replace("        jr $ra\n\nsecond", "        li $t0, %|\n\nsecond"), true).includes("%by"))
})

test("nothing is offered in comments, strings or a new name", () => {
  assert.deepStrictEqual(complete("        li $v0, 1 # mo|"), [])
  assert.deepStrictEqual(complete("        li $v0, 1 #mo|"), [])
  assert.deepStrictEqual(complete('msg: .asciiz "mo|"'), [])
  assert.deepStrictEqual(complete(".eqv SI|"), [])
  assert.deepStrictEqual(complete(".macro inc|"), [])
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
  assert.strictEqual(s.doc.lineAt(body!.to).number, 15)
})

function indentAfter(doc: string): number | null {
  const s = stateOf(doc + "\n")
  return getIndentation(s, s.doc.length)
}

test("instructions indent under a label, and labels stay at the margin", () => {
  assert.strictEqual(indentAfter(".text"), 0)
  assert.strictEqual(indentAfter("main:"), 8)
  assert.strictEqual(indentAfter("main:\n        li $v0, 1 # one"), 8)
  assert.strictEqual(indentAfter(".macro m(%a)"), 8)
  const s = stateOf("main:\n        li $v0, 1\nloop:")
  assert.strictEqual(getIndentation(s, s.doc.line(3).from), 0)
  const m = stateOf(".macro m(%a)\n        nop\n.end_macro")
  assert.strictEqual(getIndentation(m, m.doc.line(3).from), 0)
})

test("the comment toggle uses #", () => {
  const s = stateOf("        syscall\n")
  const tokens = s.languageDataAt<{line?: string}>("commentTokens", 0)
  assert.strictEqual(tokens[0].line, "#")
})

const probe = tagHighlighter([
  {tag: t.keyword, class: "keyword"},
  {tag: t.meta, class: "meta"},
  {tag: t.definition(t.labelName), class: "label"},
  {tag: t.special(t.variableName), class: "register"},
  {tag: t.local(t.variableName), class: "parameter"},
  {tag: t.variableName, class: "variableName"},
  {tag: t.number, class: "number"},
  {tag: t.string, class: "string"},
  {tag: t.lineComment, class: "comment"}
])

function classOf(code: string, text: string): string {
  const tree = mipsAssemblyLanguage.parser.parse(code)
  let found = ""
  highlightTree(tree, probe, (from, to, classes) => {
    if (!found && code.slice(from, to) == text) found = classes
  })
  return found
}

test("MIPS is highlighted by what each word is", () => {
  assert.strictEqual(classOf("        lw $a0, 4($sp)\n", "lw"), "keyword")
  assert.strictEqual(classOf("        lw $a0, 4($sp)\n", "$a0"), "register")
  assert.strictEqual(classOf("        lw $a0, 4($sp)\n", "4"), "number")
  assert.strictEqual(classOf("        move $v0, $0\n", "$0"), "register")
  assert.strictEqual(classOf(".globl main\n", ".globl"), "meta")
  assert.strictEqual(classOf("main:\n", "main:"), "label")
  assert.strictEqual(classOf("        la $a0, msg #load it\n", "msg"), "variableName")
  assert.strictEqual(classOf("        la $a0, msg #load it\n", "#load it"), "comment")
  assert.strictEqual(classOf("        lw $t0, %x($v0)\n", "%x"), "parameter")
})
