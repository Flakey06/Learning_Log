type ErrorLike = {
  name?: unknown;
  message?: unknown;
  code?: unknown;
  cause?: unknown;
};

export type DatabaseErrorCode =
  | "db_config"
  | "db_auth"
  | "db_dns"
  | "db_unreachable"
  | "db_tls"
  | "server";

function errorDetails(error: unknown) {
  const value = error && typeof error === "object" ? (error as ErrorLike) : {};
  const cause = value.cause && typeof value.cause === "object" ? (value.cause as ErrorLike) : {};
  return {
    name: String(value.name ?? ""),
    message: `${String(value.message ?? error ?? "")} ${String(cause.message ?? "")}`.toLowerCase(),
    code: value.code ?? cause.code,
  };
}

export function isDuplicateKeyError(error: unknown) {
  return errorDetails(error).code === 11000;
}

export function databaseErrorCode(error: unknown): DatabaseErrorCode {
  const { name, message, code } = errorDetails(error);

  if (message.includes("mongodb_uri is not configured")) return "db_config";
  if (code === 18 || message.includes("authentication failed") || message.includes("bad auth")) return "db_auth";
  if (message.includes("enotfound") || message.includes("querysrv") || message.includes("dns")) return "db_dns";
  if (message.includes("tls") || message.includes("ssl") || message.includes("certificate")) return "db_tls";
  if (
    name === "MongoServerSelectionError" ||
    message.includes("server selection") ||
    message.includes("timed out") ||
    message.includes("econnrefused") ||
    message.includes("network")
  ) return "db_unreachable";

  return "server";
}
