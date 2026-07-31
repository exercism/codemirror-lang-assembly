// The grammar tests prove the tree is right. These prove the thing a tree is
// for: that the highlighter attaches tags to it, and that it attaches the tag
// the reader is owed rather than any tag at all. A styleTags entry naming a
// node that does not exist is the classic silent failure here, so it is worth a
// test that looks at the classes rather than at the tree.
//
// Colour is most of what this package is. A grammar that parses a file and
// leaves half of it black has failed at the only job a highlighter has, so
// there is also a test that counts.

import {test} from "node:test"
import assert from "node:assert"
import {assemblyLanguage} from "../dist/index.js"
import {classHighlighter, highlightTree, tagHighlighter, tags as t} from "@lezer/highlight"

const probe = tagHighlighter([
  {tag: t.keyword, class: "keyword"},
  {tag: t.meta, class: "meta"},
  {tag: t.macroName, class: "macroName"},
  {tag: t.definition(t.labelName), class: "label"},
  {tag: t.special(t.variableName), class: "register"},
  {tag: t.variableName, class: "variableName"},
  {tag: t.typeName, class: "size"},
  {tag: t.number, class: "number"},
  {tag: t.string, class: "string"},
  {tag: t.character, class: "character"},
  {tag: t.atom, class: "atom"},
  {tag: t.lineComment, class: "comment"},
  {tag: t.blockComment, class: "comment"},
  {tag: t.escape, class: "escape"},
  {tag: t.definitionOperator, class: "define"},
  {tag: t.arithmeticOperator, class: "arithmetic"},
  {tag: t.compareOperator, class: "compare"},
  {tag: t.operator, class: "operator"},
  {tag: t.separator, class: "separator"},
  {tag: t.squareBracket, class: "squareBracket"},
  {tag: t.paren, class: "paren"},
  {tag: t.brace, class: "brace"},
  {tag: t.punctuation, class: "punctuation"}
])

function has(code: string, text: string, cls: string) {
  const tree = assemblyLanguage.parser.parse(code)
  const found: Array<[string, string]> = []
  highlightTree(tree, probe, (from, to, classes) => found.push([code.slice(from, to), classes]))

  const hit = found.find(([slice]) => slice === text)
  assert.ok(hit, `nothing highlighted for ${JSON.stringify(text)} in ${JSON.stringify(code)}`)
  assert.ok(
    hit![1].split(" ").includes(cls),
    `${JSON.stringify(text)} got ${hit![1]}, expected to include ${cls}`
  )
}

test("the four slots of a line each get their own tag", () => {
  has("main:\n\tret\n", "main:", "label")
  has("main:\n\tret\n", "ret", "keyword")
  has("\t.globl main\n", ".globl", "meta")
  has("%define SIZE 40\n", "%define", "macroName")
  has("; a note\n", "; a note", "comment")
})

test("an operand is coloured by what it is", () => {
  has("\tmovq %rsp, %rbp\n", "%rsp", "register")
  has("\tmov rbp,rsp\n", "rbp", "register")
  has("\tlea rdi,[msg]\n", "msg", "variableName")
  has("\tmov byte ptr [x],1\n", "byte", "size")
  has("\tmvi a,1Fh\n", "1Fh", "number")
  has("\tlda $1F\n", "$1F", "number")
  has('\tdb "Hello"\n', '"Hello"', "string")
  has("\tmvi a,'A'\n", "'A'", "character")
  has("\tdd $\n", "$", "atom")
  has("\tmov r0,#42\n", "#", "operator")
})

test("a comment character that is also an operator is told apart by where it stands", () => {
  has("* a note\n", "* a note", "comment")
  has("\tmov ax,2*3\n", "*", "arithmetic")
  has("/ a note\n", "/ a note", "comment")
  has("\tmov ax,6/2\n", "/", "arithmetic")
  has("\tmov r0,#42\t# a note\n", "# a note", "comment")
  has("\tbl printf@PLT\t@ a note\n", "@ a note", "comment")
  has("\tbl printf@PLT\n", "printf@PLT", "variableName")
  has("/* a note */\n", "/* a note */", "comment")
})

test("punctuation is punctuation and not nothing", () => {
  has("\tmov ax,1\n", ",", "separator")
  has("\tlea rdi,[msg]\n", "[", "squareBracket")
  has("\tmove.l d0,-(sp)\n", "(", "paren")
  has("\tldmia r0!,{r4-r7}\n", "{", "brace")
  has("\tldmia r0!,{r4-r7}\n", "!", "punctuation")
  has("size = 40\n", "=", "define")
  has("\tinvoke f, \\\n\t       g\n", "\\\n", "escape")
})

// What a player of the game this was written for actually sees: every character
// that is not whitespace, in a colour. The number is the one `mix
// guess.grammar_quality` reports for the corpus, and it is 100% there too.
test("nothing in a file is left uncoloured", () => {
  const code = `; sum the first ten numbers
	global	main
	section	.text
main:
	push	rbp
	mov	rbp, rsp
	xor	eax, eax
	mov	ecx, 10
.loop:
	add	eax, ecx
	loop	.loop
	lea	rdi, [fmt]
	call	printf@PLT
	leave
	ret

	section	.data
fmt	db	"%d", 10, 0
`

  const tree = assemblyLanguage.parser.parse(code)
  let tagged = 0
  highlightTree(tree, classHighlighter, (from, to) => {
    tagged += code.slice(from, to).replace(/\s/g, "").length
  })

  assert.equal(tagged, code.replace(/\s/g, "").length)
})
