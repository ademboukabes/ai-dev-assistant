#!/usr/bin/env node

import { Server } from "@modelcontextprotocol/sdk/server/index.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import {
    CallToolRequestSchema,
    ListToolsRequestSchema,
    Tool,
} from "@modelcontextprotocol/sdk/types.js";
import { z } from "zod";
import { zodToJsonSchema } from "zod-to-json-schema";

// Redirect console.log to console.error to avoid interfering with stdout
// standard MCP communications
const originalConsoleLog = console.log;
console.log = (...args) => console.error(...args);

import {
    detectDuplicates,
    detectFuzzyDuplicates,
    getProjectStats,
} from "./tools/analysisTools.js";

const server = new Server(
    {
        name: "ai-dev-assistant",
        version: "1.0.0",
    },
    {
        capabilities: {
            tools: {},
        },
    }
);

const DuplicatesSchema = z.object({
    dirPath: z.string().describe("The root directory path to analyze"),
    minSize: z
        .number()
        .optional()
        .describe("Optional minimum size in bytes to filter out small files"),
});

const FuzzyDuplicatesSchema = z.object({
    dirPath: z.string().describe("The root directory path to analyze"),
});

const ProjectStatsSchema = z.object({
    dirPath: z.string().describe("The root directory path to analyze"),
});

const tools: Tool[] = [
    {
        name: "detect_duplicates",
        description: "Finds files with exact identical content (strict duplication) using size checking and SHA-256 hashes.",
        inputSchema: zodToJsonSchema(DuplicatesSchema) as Tool["inputSchema"],
    },
    {
        name: "detect_fuzzy_duplicates",
        description: "Finds duplicate versions of code by ignoring whitespace and formatting differences (semantic duplication).",
        inputSchema: zodToJsonSchema(FuzzyDuplicatesSchema) as Tool["inputSchema"],
    },
    {
        name: "get_project_stats",
        description: "Analyzes the project structure and returns file counts by extension and total lines of code.",
        inputSchema: zodToJsonSchema(ProjectStatsSchema) as Tool["inputSchema"],
    },
];

server.setRequestHandler(ListToolsRequestSchema, async () => {
    return { tools };
});

server.setRequestHandler(CallToolRequestSchema, async (request) => {
    const { name, arguments: args } = request.params;

    try {
        switch (name) {
            case "detect_duplicates": {
                const parsed = DuplicatesSchema.safeParse(args);
                if (!parsed.success) {
                    throw new Error(`Invalid arguments: ${parsed.error.message}`);
                }
                const results = await detectDuplicates(parsed.data.dirPath, {
                    minSize: parsed.data.minSize,
                });
                return {
                    content: [{ type: "text", text: JSON.stringify(results, null, 2) }],
                };
            }

            case "detect_fuzzy_duplicates": {
                const parsed = FuzzyDuplicatesSchema.safeParse(args);
                if (!parsed.success) {
                    throw new Error(`Invalid arguments: ${parsed.error.message}`);
                }
                const results = await detectFuzzyDuplicates(parsed.data.dirPath);
                return {
                    content: [{ type: "text", text: JSON.stringify(results, null, 2) }],
                };
            }

            case "get_project_stats": {
                const parsed = ProjectStatsSchema.safeParse(args);
                if (!parsed.success) {
                    throw new Error(`Invalid arguments: ${parsed.error.message}`);
                }
                const stats = await getProjectStats(parsed.data.dirPath);
                return {
                    content: [{ type: "text", text: JSON.stringify(stats, null, 2) }],
                };
            }

            default:
                throw new Error(`Unknown tool: ${name}`);
        }
    } catch (error) {
        console.error(`Error executing tool ${name}:`, error);
        return {
            isError: true,
            content: [
                {
                    type: "text",
                    text: error instanceof Error ? error.message : String(error),
                },
            ],
        };
    }
});

async function run() {
    const transport = new StdioServerTransport();
    await server.connect(transport);
    console.error("AI Dev Assistant MCP Server running on stdio");
}

run().catch((error) => Object.assign(console, { error: originalConsoleLog }).error("Server failed to start:", error));
