import bcrypt from "bcryptjs";

const COSTO = process.env.NODE_ENV === "test" ? 4 : 10;

export const hashPassword = (password: string) => bcrypt.hash(password, COSTO);
export const verifyPassword = (password: string, hash: string) => bcrypt.compare(password, hash);
