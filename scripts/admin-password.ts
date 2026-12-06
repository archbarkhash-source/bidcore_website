// Makes the admin password's hash. Run on YOUR computer:  npm run admin:password
// It asks for the password twice (nothing is shown while you type), prints a line `ADMIN_PASSWORD_HASH=...` and nothing else. Put that line in the host's environment
// settings (Vercel > Project > Settings > Environment Variables). The password itself is never stored or sent anywhere, and nobody (including Claude) should be told it.
import { hashPassword, passwordProblem } from "../src/lib/admin-password-core";

function ask(prompt: string): Promise<string> {
  return new Promise((resolve, reject) => {
    const stdin = process.stdin;
    if (!stdin.isTTY) return reject(new Error("Run this in a terminal (it needs to read the password without showing it)."));
    process.stdout.write(prompt);
    let value = "";
    stdin.setRawMode(true);
    stdin.resume();
    stdin.setEncoding("utf8");
    const onData = (ch: string) => {
      for (const c of ch) {
        if (c === "\r" || c === "\n") {
          stdin.setRawMode(false);
          stdin.pause();
          stdin.removeListener("data", onData);
          process.stdout.write("\n");
          return resolve(value);
        }
        if (c === "\u0003") process.exit(130); // Ctrl+C
        if (c === "\u007f" || c === "\b") value = value.slice(0, -1);
        else value += c;
      }
    };
    stdin.on("data", onData);
  });
}

(async () => {
  const a = await ask("New admin password: ");
  const problem = passwordProblem(a);
  if (problem) {
    console.error(problem);
    process.exit(1);
  }
  const b = await ask("Type it again: ");
  if (a !== b) {
    console.error("The two entries are different. Nothing was made.");
    process.exit(1);
  }
  console.log(`\nADMIN_PASSWORD_HASH=${hashPassword(a)}\n\nAdd this line to the host's environment settings, then redeploy. Keep the password somewhere safe: it cannot be recovered from this line.`);
})().catch((e) => {
  console.error(String(e.message ?? e));
  process.exit(1);
});
