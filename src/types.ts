/**
 * Type definitions for the tokenization service
 */

// ===== Compromise Library Types =====
// Based on compromise/types/misc.d.ts - Term interface
// Compromise doesn't export these types from its main module, so we define them here

export interface CompromiseTerm {
	text: string;
	pre: string;
	post: string;
	normal: string;
	tags?: Set<string> | string[];
	index?: [number, number];
	id?: string;
	chunk?: string;
	dirty?: boolean;
}

// Structure returned by doc.json()
export interface CompromiseJsonResult {
	text: string;
	terms: CompromiseTerm[];
}

// ===== API Types =====

export interface TokenizationRequest {
	sentences: string[];
}

export interface Token {
	text: string;              // Original text (for display)
	normal: string;            // Normalized form (for dictionary lookup)
	tags: string[];            // POS tags (client can filter: Number, Pronoun, Copula, etc.)
}

export interface TokenizationResponse {
	results: Token[][];        // Array of token arrays (one per sentence)
}
