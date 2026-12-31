import type { ThemeMode } from "@/types/board";

export type CodeTokenKind = "plain" | "keyword" | "string" | "comment" | "number" | "function" | "type";

export interface CodeToken {
  text: string;
  kind: CodeTokenKind;
}

const LANGUAGE_ALIASES: Record<string, string> = {
  csharp: "csharp",
  cs: "csharp",
  "c#": "csharp",
  cxx: "cpp",
  "c++": "cpp",
  golang: "go",
  js: "javascript",
  jsx: "javascript",
  ts: "typescript",
  tsx: "typescript",
  py: "python",
  rb: "ruby",
  sh: "bash",
  shell: "bash",
  yml: "yaml",
  md: "markdown",
  txt: "text",
  plaintext: "text",
};

const KEYWORDS: Record<string, Set<string>> = {
  c: new Set("auto break case char const continue default do double else enum extern float for goto if inline int long register restrict return short signed sizeof static struct switch typedef union unsigned void volatile while".split(" ")),
  cpp: new Set("alignas auto bool break case catch char class const constexpr continue default delete do double else enum explicit export extern false float for friend goto if inline int long namespace new noexcept nullptr operator private protected public return short signed sizeof static struct switch template this throw try typedef typename union unsigned using virtual void volatile while".split(" ")),
  javascript: new Set("as async await break case catch class const continue debugger default delete do else export extends finally for from function get if import in instanceof let new of return set static super switch this throw try typeof var void while with yield".split(" ")),
  typescript: new Set("abstract any as async await boolean break case catch class const constructor continue declare default delete do else enum export extends finally for from function get if implements import in infer instanceof interface is keyof let namespace never new null number object of package private protected public readonly require return set static string super switch symbol this throw try type typeof undefined unique unknown var void while".split(" ")),
  python: new Set("and as assert async await break class continue def del elif else except False finally for from global if import in is lambda nonlocal not or pass raise return True try while with yield None".split(" ")),
  java: new Set("abstract assert boolean break byte case catch char class const continue default do double else enum extends final finally float for if implements import instanceof int interface long native new package private protected public return short static strictfp super switch synchronized this throw throws transient try void volatile while".split(" ")),
  csharp: new Set("abstract as async await bool break byte case catch char checked class const continue decimal default delegate do double else enum event explicit extern false finally fixed float for foreach goto if implicit in int interface internal is lock long namespace new null object operator out override params private protected public readonly ref return sbyte sealed short sizeof stackalloc static string struct switch this throw try typeof uint ulong unchecked unsafe ushort using virtual void volatile while".split(" ")),
  go: new Set("break case chan const continue default defer else fallthrough for func go goto if import interface map package range return select struct switch type var".split(" ")),
  rust: new Set("as async await break const continue crate dyn else enum extern false fn for if impl in let loop match mod move mut pub ref return self Self static struct super trait true type unsafe use where while".split(" ")),
  sql: new Set("add all alter and as asc begin between by case cast column commit constraint create database delete desc distinct drop else end exists foreign from full group having in index inner insert into is join key left like limit not null offset on or order outer primary references right rollback select set table then transaction union unique update values view when where".split(" ")),
  bash: new Set("case do done elif else esac fi for function if in select then time until while".split(" ")),
  ruby: new Set("alias and begin break case class def defined do else elsif end ensure false for if in module next nil not or redo rescue retry return self super then true undef unless until when while yield".split(" ")),
  yaml: new Set("false no null true yes".split(" ")),
  json: new Set("false null true".split(" ")),
};

const COMMON_TYPES = new Set(
  "Array BigInt Boolean Date Error Map Number Object Promise RegExp Set String Symbol WeakMap WeakSet any bool boolean byte char decimal double float int integer long never number object short string uint ulong undefined unknown void".split(" ")
);

const HASH_COMMENT_LANGUAGES = new Set(["bash", "python", "ruby", "yaml", "toml"]);
const SLASH_COMMENT_LANGUAGES = new Set(["c", "cpp", "csharp", "css", "go", "java", "javascript", "rust", "typescript"]);
const BLOCK_COMMENT_LANGUAGES = new Set([...SLASH_COMMENT_LANGUAGES, "php", "scss"]);
const MARKUP_COMMENT_LANGUAGES = new Set(["html", "markdown", "xml"]);
const NO_KEYWORDS = new Set<string>();

function normalizedLanguage(language: string): string {
  const key = language.trim().toLowerCase().replace(/[\s_]+/g, "");
  return LANGUAGE_ALIASES[key] || key;
}

function classifyWord(word: string, rest: string, keywords: Set<string>): CodeTokenKind {
  if (word === "false" || word === "null" || word === "true") return "keyword";
  if (keywords.has(word)) return "keyword";
  if (COMMON_TYPES.has(word)) return "type";
  if (/^[A-Z]/.test(word)) return "type";
  if (/^\s*\(/.test(rest)) return "function";
  return "plain";
}

function tokenizeLine(
  line: string,
  language: string,
  state: { blockComment: boolean; tripleString: string | null }
): CodeToken[] {
  const tokens: CodeToken[] = [];
  const add = (text: string, kind: CodeTokenKind) => {
    if (!text) return;
    const last = tokens[tokens.length - 1];
    if (last?.kind === kind) last.text += text;
    else tokens.push({ text, kind });
  };
  const keywords = KEYWORDS[language] ?? NO_KEYWORDS;
  const sqlComments = language === "sql";
  let i = 0;

  if (state.blockComment) {
    const close = line.indexOf("*/");
    if (close === -1) {
      add(line, "comment");
      return tokens;
    }
    add(line.slice(0, close + 2), "comment");
    state.blockComment = false;
    i = close + 2;
  }

  if (state.tripleString) {
    const close = line.indexOf(state.tripleString);
    if (close === -1) {
      add(line, "string");
      return tokens;
    }
    const end = close + state.tripleString.length;
    add(line.slice(0, end), "string");
    state.tripleString = null;
    i = end;
  }

  while (i < line.length) {
    if (MARKUP_COMMENT_LANGUAGES.has(language) && line.startsWith("<!--", i)) {
      const end = line.indexOf("-->", i + 4);
      add(line.slice(i, end === -1 ? line.length : end + 3), "comment");
      return tokens;
    }
    if (BLOCK_COMMENT_LANGUAGES.has(language) && line.startsWith("/*", i)) {
      const end = line.indexOf("*/", i + 2);
      if (end === -1) {
        add(line.slice(i), "comment");
        state.blockComment = true;
        return tokens;
      }
      add(line.slice(i, end + 2), "comment");
      i = end + 2;
      continue;
    }
    if (
      (SLASH_COMMENT_LANGUAGES.has(language) && line.startsWith("//", i)) ||
      (sqlComments && line.startsWith("--", i)) ||
      (HASH_COMMENT_LANGUAGES.has(language) && line[i] === "#")
    ) {
      add(line.slice(i), "comment");
      break;
    }

    const char = line[i];
    if (char === "'" || char === '"' || char === "`") {
      const triple = language === "python" && line.startsWith(char.repeat(3), i);
      const delimiter = triple ? char.repeat(3) : char;
      const start = i;
      i += delimiter.length;
      while (i < line.length) {
        if (line[i] === "\\") {
          i += 2;
          continue;
        }
        if (line.startsWith(delimiter, i)) {
          i += delimiter.length;
          break;
        }
        i += 1;
      }
      if (triple && !line.slice(start + delimiter.length).includes(delimiter)) {
        state.tripleString = delimiter;
      }
      add(line.slice(start, i), "string");
      continue;
    }

    const number = line.slice(i).match(/^(?:0[xob][\da-f]+|\d+(?:\.\d+)?(?:e[+-]?\d+)?n?)/i);
    if (number) {
      add(number[0], "number");
      i += number[0].length;
      continue;
    }

    const word = line.slice(i).match(/^[A-Za-z_$][\w$]*/);
    if (word) {
      const rest = line.slice(i + word[0].length);
      add(word[0], classifyWord(word[0], rest, keywords));
      i += word[0].length;
      continue;
    }

    add(char, "plain");
    i += 1;
  }

  return tokens;
}

export function tokenizeCode(source: string, languageName: string): CodeToken[][] {
  const language = normalizedLanguage(languageName);
  const state = { blockComment: false, tripleString: null as string | null };
  return source.split("\n").map((line) => tokenizeLine(line, language, state));
}

export function getCodeTokenColor(kind: CodeTokenKind, theme: ThemeMode): string {
  const darkColors: Record<CodeTokenKind, string> = {
    plain: "#d1d5db",
    keyword: "#c4b5fd",
    string: "#86efac",
    comment: "#9295a5",
    number: "#fbbf24",
    function: "#7dd3fc",
    type: "#f0abfc",
  };
  const lightColors: Record<CodeTokenKind, string> = {
    plain: "#292722",
    keyword: "#6d28d9",
    string: "#047857",
    comment: "#777267",
    number: "#b45309",
    function: "#0369a1",
    type: "#a21caf",
  };
  return (theme === "dark" ? darkColors : lightColors)[kind];
}
