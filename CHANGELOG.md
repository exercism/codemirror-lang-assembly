## 0.1.1 (2026-08-06)

The repository link, which npm renders as a link and a browser cannot follow
with `git+` in front of it.

## 0.1.0 (2026-07-31)

### First release

Assembly language support: a Lezer grammar covering the shape every assembler
shares, plus highlighting, folding and completion for directives, operand widths
and registers.

CodeMirror 6 has never shipped assembly, and no Lezer grammar for it existed
anywhere, so there was nothing to be compatible with. What an editor could
offer until now was the CodeMirror 5 stream mode for the GNU assembler, which
knows AT&T syntax and nothing else.

The grammar was developed against the 1966 assembly snippets of the
language-guessing corpus behind codincod.com, which carry 8080, Z80, NASM,
FASM, MASM, gas in both syntaxes, 68000, ARM, 6502, MIPS, PDP-8 and the IBM 360
assemblers. 97.81% of them parse with no error node, and 100% of their
non-whitespace characters come back with a highlight tag, against the 30.39%
the stream mode tagged.
