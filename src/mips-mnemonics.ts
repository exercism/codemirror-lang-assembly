import {wordSet} from "./vocabulary.js"

/** The MIPS32 instructions that MARS assembles, offered where a statement starts. */
export const INSTRUCTIONS = wordSet(`
  add addu addi addiu sub subu and andi or ori xor xori nor
  sll srl sra sllv srlv srav slt sltu slti sltiu lui
  mult multu div divu mfhi mflo mthi mtlo madd maddu msub msubu mul clo clz
  movn movz movf movt
  beq bne bgez bgezal bgtz blez bltz bltzal j jal jr jalr
  lb lbu lh lhu lw lwl lwr ll sb sh sw swl swr sc
  syscall break eret nop
  teq teqi tne tnei tge tgeu tgei tgeiu tlt tltu tlti tltiu
  mfc0 mtc0 mfc1 mtc1 lwc1 swc1 ldc1 sdc1 bc1t bc1f
  add.s add.d sub.s sub.d mul.s mul.d div.s div.d
  abs.s abs.d neg.s neg.d mov.s mov.d sqrt.s sqrt.d
  movn.s movn.d movz.s movz.d movf.s movf.d movt.s movt.d
  cvt.s.d cvt.d.s cvt.w.s cvt.w.d cvt.s.w cvt.d.w
  c.eq.s c.eq.d c.lt.s c.lt.d c.le.s c.le.d
  ceil.w.s ceil.w.d floor.w.s floor.w.d round.w.s round.w.d trunc.w.s trunc.w.d
`)

/** The pseudo-instructions that MARS expands into one or more instructions. */
export const PSEUDO_INSTRUCTIONS = wordSet(`
  li la move not neg negu abs
  b beqz bnez bge bgeu bgt bgtu ble bleu blt bltu
  subi subiu seq sne sge sgeu sgt sgtu sle sleu
  rem remu mulo mulou mulu rol ror
  ld sd ulw usw ulh ulhu ush
  l.s l.d s.s s.d
`)

export const MNEMONICS = [...INSTRUCTIONS, ...PSEUDO_INSTRUCTIONS]
