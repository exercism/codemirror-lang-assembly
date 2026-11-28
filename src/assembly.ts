import {parser} from "./parser.js"
import {LRLanguage, LanguageSupport, foldNodeProp, foldInside} from "@codemirror/language"
import {styleTags, tags as t} from "@lezer/highlight"
import {completeFromList, CompletionSource} from "@codemirror/autocomplete"
import {DIRECTIVES, DOT_DIRECTIVES, REGISTERS, SIZE_KEYWORDS} from "./tokens.js"

export const assemblyLanguage = LRLanguage.define({
  name: "assembly",
  parser: parser.configure({
    props: [
      foldNodeProp.add({
        Parens: foldInside,
        Brackets: foldInside,
        Braces: foldInside,
        BlockComment: foldInside
      }),
      styleTags({
        Mnemonic: t.keyword,
        DirectiveName: t.meta,
        MacroName: t.macroName,
        Label: t.definition(t.labelName),
        Register: t.special(t.variableName),
        SizeKeyword: t.typeName,
        Identifier: t.variableName,
        Number: t.number,
        "String RawString": t.string,
        Char: t.character,
        Here: t.atom,
        MacroParameter: t.local(t.variableName),
        ImmediatePrefix: t.operator,
        // The Ctrl-Z a DOS assembler wrote at the end of a file, and
        // whatever somebody left behind it.
        EndMarker: t.comment,
        "LineComment StatementComment": t.lineComment,
        BlockComment: t.blockComment,
        Continuation: t.escape,
        "ArithOp Star Slash Percent": t.arithmeticOperator,
        CompareOp: t.compareOperator,
        AssignOp: t.definitionOperator,
        Equals: t.operator,
        ",": t.separator,
        ": ? Bang": t.punctuation,
        "( )": t.paren,
        "[ ]": t.squareBracket,
        "{ }": t.brace
      })
    ]
  }),
  languageData: {
    // Every assembler in the corpus this was measured against takes a
    // semicolon, and the ones that take something else take it as well.
    commentTokens: {line: ";"},
    closeBrackets: {brackets: ["(", "[", "{", '"', "'"]}
  }
})

function proposals(from: Set<string>, type: string) {
  return [...from].map((label) => ({label, type}))
}

/// Autocompletion for the assembler's own vocabulary: the directives that
/// reserve storage and open sections, the GNU assembler's dot-prefixed set, the
/// widths an Intel-syntax operand can carry, and the registers of every
/// instruction set the grammar knows. Mnemonics are not proposed, because a
/// mnemonic belongs to a processor rather than to assembly.
export const assemblyCompletion: CompletionSource = completeFromList([
  ...proposals(DIRECTIVES, "keyword"),
  ...proposals(DOT_DIRECTIVES, "keyword"),
  ...proposals(SIZE_KEYWORDS, "type"),
  ...proposals(REGISTERS, "variable")
])

/// Assembly language support, with completion for directives, operand widths
/// and registers.
export function assembly() {
  return new LanguageSupport(assemblyLanguage, [
    assemblyLanguage.data.of({autocomplete: assemblyCompletion})
  ])
}

export {parser}
