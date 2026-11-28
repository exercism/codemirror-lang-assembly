import {EditorState, Extension} from "@codemirror/state"
import {SyntaxNode} from "@lezer/common"
import {foldService, getIndentUnit, indentService, syntaxTree} from "@codemirror/language"
import {LabelStyle, isLocalLabel, statementWord} from "./locals.js"

/**
 * A block of lines that an assembler opens and closes with a word, such as
 * `%macro` and `%endmacro`. `open` and `close` match the first word of a
 * statement, in lower case.
 */
export interface BlockWords {
  open: RegExp
  close: RegExp
}

/** Statements that end a function's body when folding from its label. */
export interface LayoutOptions {
  blocks: readonly BlockWords[]
  /** Directives that start something new, such as `section` and `global`. */
  sectionBreaks: RegExp
  /** How the assembler scopes labels. The default is `"nasm"`. */
  labels?: LabelStyle
  /** The strings that open a comment at the end of a line. The default is `;`. */
  lineComments?: readonly string[]
}

const STATEMENTS = new Set(["Instruction", "Directive", "Preprocessor", "Assignment", "Data", "Label", "Block"])

function lineEndBefore(state: EditorState, pos: number): number {
  const line = state.doc.lineAt(pos)
  return line.number > 1 ? state.doc.line(line.number - 1).to : line.from
}

function blockOf(options: LayoutOptions, word: string, side: "open" | "close"): BlockWords | null {
  return options.blocks.find((block) => block[side].test(word)) ?? null
}

/**
 * Folding for a flat tree. Every statement is a child of the program, so a
 * block is found by walking along the statements. A block such as `%macro`
 * folds to its closing word. A global code label folds to the last statement
 * before the next global label or section directive, which is the body of the
 * function it names.
 */
function foldStatements(options: LayoutOptions) {
  return foldService.of((state, lineStart, lineEnd) => {
    const tree = syntaxTree(state)
    let first = tree.topNode.childAfter(lineStart)
    while (first && !STATEMENTS.has(first.name) && first.from < lineEnd) first = first.nextSibling
    if (!first || first.from >= lineEnd) return null
    const doc = state.doc

    const word = statementWord(doc, first)
    const block = first.name == "Label" ? null : blockOf(options, word, "open")
    if (block) {
      let depth = 0
      for (let node = first.nextSibling; node; node = node.nextSibling) {
        const next = statementWord(doc, node)
        if (block.open.test(next)) depth++
        else if (block.close.test(next) && depth-- == 0) {
          const to = lineEndBefore(state, node.from)
          return to > lineEnd ? {from: lineEnd, to} : null
        }
      }
      return null
    }

    if (first.name != "Label") return null
    const name = doc.sliceString(first.from, first.to).replace(/:+$/, "")
    if (isLocalLabel(name, options.labels)) return null
    let last: SyntaxNode | null = null
    for (let node = first.nextSibling; node; node = node.nextSibling) {
      if (!STATEMENTS.has(node.name)) continue
      if (node.name == "Label") {
        const other = doc.sliceString(node.from, node.to).replace(/:+$/, "")
        if (!isLocalLabel(other, options.labels)) break
      } else if (options.sectionBreaks.test(statementWord(doc, node))) {
        break
      }
      last = node
    }
    if (!last) return null
    const to = doc.lineAt(last.to).to
    return to > lineEnd ? {from: lineEnd, to} : null
  })
}

// A label alone on its line, such as `main:` or `.loop:`.
const LABEL_LINE = /^\s*(%%|\.\.@|\.)?[\w$?@.]+::?\s*$/
const LABEL_START = /^\s*(%%|\.\.@|\.)?[\w$?@.]+::?/

/** A line without its comment, for reading its first word. */
function code(line: string, comments: readonly string[]): string {
  let quote = ""
  for (let i = 0; i < line.length; i++) {
    const ch = line[i]
    if (quote) {
      if (ch == quote) quote = ""
    } else if (ch == '"' || ch == "'" || ch == "`") {
      quote = ch
    } else if (comments.some((comment) => line.startsWith(comment, i))) {
      return line.slice(0, i).trimEnd()
    }
  }
  return line.trimEnd()
}

function firstWord(line: string): string {
  return /^\s*([%.\w$?@]+)/.exec(line.replace(LABEL_START, ""))?.[1]?.toLowerCase() ?? ""
}

function indentOf(state: EditorState, text: string): number {
  let column = 0
  for (const ch of text) {
    if (ch == " ") column++
    else if (ch == "\t") column += state.tabSize - (column % state.tabSize)
    else break
  }
  return column
}

/**
 * Indentation as assembly is written: labels and section directives at the
 * margin, and instructions one unit in. A line after a label on its own is
 * indented, and the body of a block such as `%macro` is indented one unit
 * further than its opening line. A label or a closing word such as
 * `%endmacro` lines up with the block's opening line.
 */
function indentStatements(options: LayoutOptions) {
  return indentService.of((context, pos) => {
    const {state} = context
    const unit = getIndentUnit(state)
    const line = state.doc.lineAt(pos)
    const comments = options.lineComments ?? [";"]
    const current = code(line.text.slice(pos - line.from), comments)
    const currentWord = firstWord(current)

    // The block that the line is in: its opening line's indent, or -1 at the top.
    let depth = 0
    let blockIndent = -1
    let previous: string | null = null
    for (let number = line.number - 1; number >= 1; number--) {
      const text = code(state.doc.line(number).text, comments)
      if (!text.trim()) continue
      if (previous == null) previous = text
      const word = firstWord(text)
      if (options.blocks.some((block) => block.close.test(word))) depth++
      else if (options.blocks.some((block) => block.open.test(word)) && depth-- == 0) {
        blockIndent = indentOf(state, text)
        break
      }
    }
    const base = blockIndent < 0 ? 0 : blockIndent

    if (options.blocks.some((block) => block.close.test(currentWord))) return base
    if (LABEL_START.test(current)) return base
    if (options.sectionBreaks.test(currentWord)) return base

    if (previous == null) return 0
    const previousIndent = indentOf(state, previous)
    const previousWord = firstWord(previous)
    if (LABEL_LINE.test(previous)) return previousIndent + unit
    if (options.blocks.some((block) => block.open.test(previousWord))) return previousIndent + unit
    if (blockIndent >= 0 && previousIndent <= blockIndent) return blockIndent + unit
    return previousIndent
  })
}

/** Folding and indentation for the blocks and labels of one assembler. */
export function assemblyLayout(options: LayoutOptions): Extension {
  return [foldStatements(options), indentStatements(options)]
}
