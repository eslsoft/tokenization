/**
 * Tokenization Service - Batch text tokenization API for vocabulary lookup
 * 
 * Use case: Users see content and need to check which words are in their vocabulary book
 * Input: Array of sentences
 * Output: Array of token arrays (one per sentence)
 */

import compromise from 'compromise';
import type { Token, TokenizationRequest, CompromiseJsonResult } from './types';

// Configuration
const MAX_SENTENCES = 100; // Maximum sentences per request
const MAX_SENTENCE_LENGTH = 10000; // Maximum characters per sentence

// ===== Core Tokenization Logic =====

/**
 * Tokenize an array of sentences into normalized tokens
 * @param sentences - Array of sentences to tokenize
 * @returns Array of token arrays (one per sentence)
 */
export function tokenizeSentences(sentences: string[]): Token[][] {
	return sentences.map((sentence) => {
		if (typeof sentence !== 'string') {
			return [];
		}
		
		// Parse with Compromise
		const doc = compromise(sentence);
		const json = doc.json() as CompromiseJsonResult[];
		
		// Flatten all sentences in case the input contains multiple sentences
		const allTerms = json.flatMap((s) => s.terms || []);
		
		if (allTerms.length === 0) {
			return [];
		}
		
		// Extract tokens from JSON output
		return allTerms.map((term) => {
			// Use term.normal which is lowercase, or text.toLowerCase() as fallback
			const normal = term.normal || term.text.toLowerCase();
			
			// Convert tags from Set to Array if needed
			const tags = term.tags 
				? (term.tags instanceof Set ? Array.from(term.tags) : term.tags)
				: [];
			
			return {
				text: term.text,
				normal,
				tags,
			};
		});
	});
}

// ===== Main Handler =====

// CORS headers
const CORS_HEADERS = {
	'Access-Control-Allow-Origin': '*',
	'Access-Control-Allow-Methods': 'POST, OPTIONS',
	'Access-Control-Allow-Headers': 'Content-Type',
};

/**
 * Helper function to create JSON response
 */
function jsonResponse(data: object, status = 200): Response {
	return new Response(JSON.stringify(data), {
		status,
		headers: { ...CORS_HEADERS, 'Content-Type': 'application/json' },
	});
}

/**
 * Helper function to create error response
 */
function errorResponse(message: string, status = 400): Response {
	return jsonResponse({ error: message }, status);
}

export default {
	async fetch(request, env, ctx): Promise<Response> {
		// Handle CORS preflight
		if (request.method === 'OPTIONS') {
			return new Response(null, { headers: CORS_HEADERS });
		}
		
		// Only allow POST
		if (request.method !== 'POST') {
			return errorResponse('Method not allowed. Use POST.', 405);
		}
		
		try {
			const body = await request.json() as TokenizationRequest;
			
			// Validate input
			if (!body.sentences || !Array.isArray(body.sentences)) {
				return errorResponse('Invalid input: "sentences" field is required and must be an array');
			}
			
			if (body.sentences.length > MAX_SENTENCES) {
				return errorResponse(`Too many sentences. Maximum allowed is ${MAX_SENTENCES}`);
			}
			
			// Validate sentence lengths
			for (const sentence of body.sentences) {
				if (typeof sentence === 'string' && sentence.length > MAX_SENTENCE_LENGTH) {
					return errorResponse(`Sentence too long. Maximum allowed is ${MAX_SENTENCE_LENGTH} characters`);
				}
			}
			
			// Process and return results
			const results = tokenizeSentences(body.sentences);
			return jsonResponse({ results });
			
		} catch (error) {
			const message = error instanceof Error ? error.message : 'Unknown error';
			return errorResponse(`Invalid request: ${message}`);
		}
	},
} satisfies ExportedHandler<Env>;
