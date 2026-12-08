export type PasswordOptions = {
  length: number;
  lowercase?: boolean;
  uppercase?: boolean;
  numbers?: boolean;
  symbols?: boolean;
  excludeConfusing?: boolean;
};
export function getPasswordAlphabet(options: Omit<PasswordOptions, 'length'>): string;
export function generatePassword(options: PasswordOptions, cryptoProvider?: Pick<Crypto, 'getRandomValues'>): string;
export function estimatePasswordEntropy(length: number, alphabetSize: number): number;
