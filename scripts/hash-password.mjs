import { randomBytes, scrypt } from 'node:crypto';
import { createInterface } from 'node:readline';
import { Writable } from 'node:stream';
if (!process.stdin.isTTY)
  throw new Error(
    (
      "Jalankan dari terminal interaktif agar password tidak masuk command " +
      "history."
    ),
  );
const muted = new Writable({
  /** Writes hash password data for the caller. */
  write(_chunk, _encoding, callback) {
    callback();
  },
});
const terminal = createInterface({
  input: process.stdin,
  output: muted,
  terminal: true,
});
process.stdout.write(
  'Password baru (12–128 karakter, input disembunyikan): ',
);
const password = await new Promise((resolve) =>
  terminal.question('', resolve),
);
terminal.close();
process.stdout.write('\n');
if (password.length < 12 || password.length > 128)
  throw new Error('Panjang password harus 12–128 karakter.');
const salt = randomBytes(16);
const hash = await new Promise((resolve, reject) =>
  scrypt(password, salt, 64, (error, value) =>
    error ? reject(error) : resolve(value),
  ),
);
process.stdout.write(`${salt.toString('hex')}.${hash.toString('hex')}\n`);
