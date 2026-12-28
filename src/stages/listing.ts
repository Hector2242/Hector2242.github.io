/**
 * A stretch of one of the paper's own test programs: the Lua interpreter, compiled with GCC
 * at -O2 and disassembled. The compiler's symbol table says where the functions start.
 * `network` is how sure the paper's network is that one starts there (setup E2b, first run).
 */
export interface Instruction { address: number; name: string; operands: string; network: number; starts?: string }

export const LISTING: Instruction[] = [
  { address: 0x18d55, name: 'mov', operands: 'rax, r13', network: 0 },
  { address: 0x18d58, name: 'pop', operands: 'r12', network: 0 },
  { address: 0x18d5a, name: 'pop', operands: 'r13', network: 0 },
  { address: 0x18d5c, name: 'pop', operands: 'r14', network: 0 },
  { address: 0x18d5e, name: 'ret', operands: '', network: 0 },
  { address: 0x18d5f, name: 'nop', operands: '', network: 0 },
  { address: 0x18d60, name: 'mov', operands: 'rdi, [rdi + 0x18]', network: 0.827, starts: 'lua_close' },
  { address: 0x18d64, name: 'add', operands: 'rdi, 0x588', network: 0 },
  { address: 0x18d6b, name: 'jmp', operands: '0x18560', network: 0 },
  { address: 0x18d70, name: 'mov', operands: 'rcx, [rdi + 0x18]', network: 0.001, starts: 'luaE_warning' },
  { address: 0x18d74, name: 'mov', operands: 'rax, [rcx + 0x570]', network: 0 },
  { address: 0x18d7b, name: 'test', operands: 'rax, rax', network: 0 },
  { address: 0x18d7e, name: 'je', operands: '0x18d90', network: 0 },
  { address: 0x18d80, name: 'mov', operands: 'rdi, [rcx + 0x578]', network: 0 },
  { address: 0x18d87, name: 'jmp', operands: 'rax', network: 0 },
  { address: 0x18d89, name: 'nop', operands: '[rax]', network: 0 },
  { address: 0x18d90, name: 'ret', operands: '', network: 0 },
  { address: 0x18d91, name: 'nop', operands: 'cs:[rax + rax]', network: 0 },
  { address: 0x18d9c, name: 'nop', operands: '[rax]', network: 0 },
  { address: 0x18da0, name: 'push', operands: 'r12', network: 1, starts: 'luaE_warnerror' },
  { address: 0x18da2, name: 'mov', operands: 'r12, rsi', network: 0 },
  { address: 0x18da5, name: 'push', operands: 'rbp', network: 0 },
  { address: 0x18da6, name: 'lea', operands: 'rbp, [rip + 0x1d730]', network: 0 },
  { address: 0x18dad, name: 'push', operands: 'rbx', network: 0 },
  { address: 0x18dae, name: 'mov', operands: 'rdx, [rdi + 0x10]', network: 0 },
];

/** Compilers fill gaps with instructions that do nothing. */
const isPadding = ({ name }: Instruction) => name === 'nop' || name === 'int3';

/** The one-line rule: a function starts right after a return or padding. */
export const ruleSays = (listing: Instruction[], i: number) =>
  i > 0 && !isPadding(listing[i]) && (listing[i - 1].name === 'ret' || isPadding(listing[i - 1]));

export interface Score { found: number; missed: number; falseAlarms: number }

export function score(listing: Instruction[], picked: (i: number) => boolean): Score {
  let [found, missed, falseAlarms] = [0, 0, 0];
  listing.forEach(({ starts }, i) => {
    if (starts && picked(i)) found++;
    else if (starts) missed++;
    else if (picked(i)) falseAlarms++;
  });
  return { found, missed, falseAlarms };
}
