import { toNextJsHandler } from "better-auth/next-js";
import { getAuth } from "@/server/container";

// Resolved per request so building the app never needs database credentials.
export const GET = (request: Request) => toNextJsHandler(getAuth()).GET(request);
export const POST = (request: Request) => toNextJsHandler(getAuth()).POST(request);
