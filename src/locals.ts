import {SyntaxNode, Tree} from "@lezer/common"
import {Text} from "@codemirror/state"

/** A name declared in the file, with the part of the file where it can be used. */
export interface DeclaredName {
  name: string
  /** A completion type: "function", "label", "variable", "constant" or "macro". */
  type: string
  /** Where the declaration starts. */
  at: number
  /** The range where the name is in scope. A global name covers the whole file. */
  from: number
  to: number
}

const DATA = /^(d[bwdqtoyz]|res[bwdqtoyz]|times|incbin|istruc|\.(byte|word|long|quad|ascii|asciz|string|zero|space|skip|fill|int|short|hword|octa|float|double))$/i
const CONSTANT = /^(equ|\.equ|\.set|\.equiv|set)$/i
const DEFINE = /^%[ix]?(define|xdefine|assign|deftok|defstr|strlen|strcat|substr)$|^%i?xdefine$|^#define$/i
const MACRO_OPEN = /^(%i?macro|\.macro|macro)$/i
const MACRO_CLOSE = /^(%endmacro|\.endm|\.endmacro|endm|endmacro)$/i

function text(doc: Text, node: SyntaxNode): string {
  return doc.sliceString(node.from, node.to)
}

/** The name of a statement node: its mnemonic, directive or preprocessor word. */
export function statementWord(doc: Text, node: SyntaxNode): string {
  const first = node.firstChild
  return first ? text(doc, first).toLowerCase() : ""
}

/** The first word in a statement's operands, such as `SIZE` in `%define SIZE 8`. */
function firstOperandWord(doc: Text, node: SyntaxNode): SyntaxNode | null {
  const operand = node.getChild("Operands")?.getChild("Operand")
  const first = operand?.firstChild
  if (!first) return null
  return first.name == "Identifier" || first.name == "Register" || first.name == "Mnemonic"
    ? first
    : null
}

/** Whether a label is local: `.loop` to NASM and gas, `%%end` inside a NASM macro. */
export function isLocalLabel(name: string): boolean {
  return (name.startsWith(".") && !name.startsWith("..@")) || name.startsWith("%%")
}

const cache = new WeakMap<Tree, DeclaredName[]>()

/**
 * The names declared in the file. A label, an `equ` constant, a `%define`
 * and a macro are global. A local label such as `.loop` belongs to the global
 * label before it, as NASM reads it. A `%%end` label belongs to the macro it
 * is written in. A field such as `.size` inside `struc item` is offered as
 * `item.size`, and the structure also gives `item_size`.
 */
export function declaredNames(tree: Tree, doc: Text): DeclaredName[] {
  const cached = cache.get(tree)
  if (cached) return cached

  const names: DeclaredName[] = []
  const end = doc.length
  let ownerFrom = 0
  let pendingLocals: DeclaredName[] = []
  let macro: {from: number; labels: DeclaredName[]} | null = null
  let struc: string | null = null

  const closeOwner = (at: number) => {
    for (const local of pendingLocals) local.to = at
    pendingLocals = []
  }

  for (let node = tree.topNode.firstChild; node; node = node.nextSibling) {
    if (node.name == "Label") {
      const name = text(doc, node).replace(/:+$/, "")
      const next = node.nextSibling
      const nextWord = next && sameLine(doc, node, next) ? statementWord(doc, next) : ""
      const type = CONSTANT.test(nextWord) || next?.name == "Assignment"
        ? "constant"
        : DATA.test(nextWord) ? "variable" : null

      if (struc && name.startsWith(".")) {
        names.push({name: struc + name, type: "constant", at: node.from, from: 0, to: end})
      } else if (name.startsWith("%%")) {
        if (macro) {
          const label = {name, type: "label", at: node.from, from: macro.from, to: end}
          macro.labels.push(label)
          names.push(label)
        }
      } else if (isLocalLabel(name)) {
        const local = {name, type: type ?? "label", at: node.from, from: ownerFrom, to: end}
        pendingLocals.push(local)
        names.push(local)
      } else {
        if (!type) {
          closeOwner(node.from)
          ownerFrom = node.from
        }
        names.push({name, type: type ?? "function", at: node.from, from: 0, to: end})
      }
      continue
    }

    if (node.name != "Preprocessor" && node.name != "Directive" && node.name != "Instruction") continue
    const word = statementWord(doc, node)
    const named = firstOperandWord(doc, node)

    if (DEFINE.test(word) && named) {
      names.push({name: text(doc, named), type: "constant", at: named.from, from: 0, to: end})
    } else if (MACRO_OPEN.test(word) && named) {
      names.push({name: text(doc, named), type: "macro", at: named.from, from: 0, to: end})
      macro = {from: node.from, labels: []}
    } else if (MACRO_CLOSE.test(word) && macro) {
      for (const label of macro.labels) label.to = node.to
      macro = null
    } else if (word == "struc" && named) {
      struc = text(doc, named)
      names.push({name: struc, type: "type", at: named.from, from: 0, to: end})
      names.push({name: struc + "_size", type: "constant", at: named.from, from: 0, to: end})
    } else if (word == "endstruc") {
      struc = null
    } else if ((word == "extern" || word == "extrn" || word == ".extern") && node.getChild("Operands")) {
      for (const operand of node.getChild("Operands")!.getChildren("Operand")) {
        const first = operand.firstChild
        if (first?.name == "Identifier") {
          names.push({name: text(doc, first), type: "function", at: first.from, from: 0, to: end})
        }
      }
    }
  }

  cache.set(tree, names)
  return names
}

function sameLine(doc: Text, a: SyntaxNode, b: SyntaxNode): boolean {
  return doc.lineAt(a.from).number == doc.lineAt(b.from).number
}

/** The names that can be used at `pos`, with the newest declaration of each. */
export function namesInScope(tree: Tree, doc: Text, pos: number): DeclaredName[] {
  const seen = new Map<string, DeclaredName>()
  for (const name of declaredNames(tree, doc)) {
    if (pos < name.from || pos > name.to) continue
    if (!seen.has(name.name)) seen.set(name.name, name)
  }
  return [...seen.values()]
}
