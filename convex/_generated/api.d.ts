/* eslint-disable */
/**
 * Generated `api` utility.
 *
 * THIS CODE IS AUTOMATICALLY GENERATED.
 *
 * To regenerate, run `npx convex dev`.
 * @module
 */

import type * as artifacts from "../artifacts.js";
import type * as chat from "../chat.js";
import type * as files from "../files.js";
import type * as http from "../http.js";
import type * as lib_llm from "../lib/llm.js";
import type * as lib_mdToTree from "../lib/mdToTree.js";
import type * as messages from "../messages.js";
import type * as myFunctions from "../myFunctions.js";
import type * as processing from "../processing.js";
import type * as rag from "../rag.js";
import type * as sessions from "../sessions.js";
import type * as upload from "../upload.js";
import type * as workflowManager from "../workflowManager.js";

import type {
  ApiFromModules,
  FilterApi,
  FunctionReference,
} from "convex/server";

declare const fullApi: ApiFromModules<{
  artifacts: typeof artifacts;
  chat: typeof chat;
  files: typeof files;
  http: typeof http;
  "lib/llm": typeof lib_llm;
  "lib/mdToTree": typeof lib_mdToTree;
  messages: typeof messages;
  myFunctions: typeof myFunctions;
  processing: typeof processing;
  rag: typeof rag;
  sessions: typeof sessions;
  upload: typeof upload;
  workflowManager: typeof workflowManager;
}>;

/**
 * A utility for referencing Convex functions in your app's public API.
 *
 * Usage:
 * ```js
 * const myFunctionReference = api.myModule.myFunction;
 * ```
 */
export declare const api: FilterApi<
  typeof fullApi,
  FunctionReference<any, "public">
>;

/**
 * A utility for referencing Convex functions in your app's internal API.
 *
 * Usage:
 * ```js
 * const myFunctionReference = internal.myModule.myFunction;
 * ```
 */
export declare const internal: FilterApi<
  typeof fullApi,
  FunctionReference<any, "internal">
>;

export declare const components: {
  workflow: import("@convex-dev/workflow/_generated/component.js").ComponentApi<"workflow">;
};
