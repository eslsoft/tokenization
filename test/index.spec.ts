import { env, createExecutionContext, waitOnExecutionContext, SELF } from 'cloudflare:test';
import { describe, it, expect } from 'vitest';
import worker, { tokenizeSentences } from '../src/index';

// ===== Unit Tests for Core Tokenization Logic =====

describe('tokenizeSentences', () => {
	it('should tokenize a simple sentence', () => {
		const result = tokenizeSentences(['Hello world!']);
		
		expect(result).toHaveLength(1);
		expect(result[0]).toHaveLength(2);
		
		// First token: "Hello"
		expect(result[0][0]).toMatchObject({
			text: 'Hello',
			normal: 'hello',
		});
		expect(result[0][0].tags).toBeDefined();
		
		// Second token: "world"
		expect(result[0][1]).toMatchObject({
			text: 'world',
			normal: 'world',
		});
		expect(result[0][1].tags).toBeDefined();
	});

	it('should tokenize multiple sentences', () => {
		const result = tokenizeSentences([
			'I love programming.',
			'The cat is sleeping.'
		]);
		
		expect(result).toHaveLength(2);
		expect(result[0].length).toBeGreaterThan(0);
		expect(result[1].length).toBeGreaterThan(0);
		
		// Verify first sentence tokens
		const firstSentence = result[0];
		expect(firstSentence.some(t => t.normal === 'i')).toBe(true);
		expect(firstSentence.some(t => t.normal === 'love')).toBe(true);
		expect(firstSentence.some(t => t.normal === 'programming')).toBe(true);
		
		// Verify second sentence tokens
		const secondSentence = result[1];
		expect(secondSentence.some(t => t.normal === 'cat')).toBe(true);
		expect(secondSentence.some(t => t.normal === 'sleeping')).toBe(true);
	});

	it('should normalize text to lowercase', () => {
		const result = tokenizeSentences(['HELLO World']);
		
		expect(result[0][0].text).toBe('HELLO');
		expect(result[0][0].normal).toBe('hello');
		expect(result[0][1].text).toBe('World');
		expect(result[0][1].normal).toBe('world');
	});

	it('should include POS tags', () => {
		const result = tokenizeSentences(['The quick brown fox jumps.']);
		
		result[0].forEach(token => {
			expect(token.tags).toBeDefined();
			expect(Array.isArray(token.tags)).toBe(true);
		});
		
		// "The" should be tagged as a determiner
		const theToken = result[0].find(t => t.normal === 'the');
		expect(theToken).toBeDefined();
		expect(theToken!.tags.length).toBeGreaterThan(0);
	});

	it('should handle contractions correctly', () => {
		const result = tokenizeSentences(["I'm going to the store."]);
		
		expect(result[0].length).toBeGreaterThan(0);
		
		// Should have tokens for the contraction
		const tokens = result[0].map(t => t.normal);
		expect(tokens.some(t => t === 'i' || t === "i'm")).toBe(true);
	});

	it('should handle possessives', () => {
		const result = tokenizeSentences(["John's book is here."]);
		
		expect(result[0].length).toBeGreaterThan(0);
		const tokens = result[0].map(t => t.normal);
		expect(tokens.some(t => t.includes('john'))).toBe(true);
		expect(tokens.some(t => t === 'book')).toBe(true);
	});

	it('should handle numbers', () => {
		const result = tokenizeSentences(['I have 123 apples.']);
		
		const numberToken = result[0].find(t => t.text === '123');
		expect(numberToken).toBeDefined();
		expect(numberToken!.tags).toContain('Value');
	});

	it('should handle punctuation', () => {
		const result = tokenizeSentences(['Hello, world!']);
		
		// Compromise typically strips or handles punctuation
		// Verify that main words are present
		const tokens = result[0].map(t => t.normal);
		expect(tokens.some(t => t === 'hello')).toBe(true);
		expect(tokens.some(t => t === 'world')).toBe(true);
	});

	it('should handle empty string', () => {
		const result = tokenizeSentences(['']);
		
		expect(result).toHaveLength(1);
		expect(result[0]).toEqual([]);
	});

	it('should handle non-string inputs gracefully', () => {
		const result = tokenizeSentences([null as any, undefined as any, 123 as any]);
		
		expect(result).toHaveLength(3);
		expect(result[0]).toEqual([]);
		expect(result[1]).toEqual([]);
		expect(result[2]).toEqual([]);
	});

	it('should handle empty array', () => {
		const result = tokenizeSentences([]);
		
		expect(result).toEqual([]);
	});

	it('should preserve original text case in text field', () => {
		const result = tokenizeSentences(['ThE QuIcK bRoWn FoX']);
		
		result[0].forEach(token => {
			// text should preserve original case
			expect(token.text).not.toBe(token.text.toLowerCase());
			// normal should be lowercase
			expect(token.normal).toBe(token.normal.toLowerCase());
		});
	});

	it('should handle special characters', () => {
		const result = tokenizeSentences(['Hello @world #test']);
		
		expect(result[0].length).toBeGreaterThan(0);
		// Should tokenize the words at minimum
		const normals = result[0].map(t => t.normal);
		expect(normals.some(t => t.includes('hello'))).toBe(true);
		expect(normals.some(t => t.includes('world'))).toBe(true);
	});

	it('should handle complex sentence structure', () => {
		const result = tokenizeSentences([
			'Although I was tired, I kept working on the project because the deadline was approaching.'
		]);
		
		expect(result[0].length).toBeGreaterThan(10);
		
		// Verify key words are present
		const normals = result[0].map(t => t.normal);
		expect(normals).toContain('tired');
		expect(normals).toContain('working');
		expect(normals).toContain('project');
		expect(normals).toContain('deadline');
	});

	it('should handle input containing multiple sentences', () => {
		// When a single input string contains multiple sentences (separated by periods)
		const result = tokenizeSentences(['Hello world. This is a test.']);
		
		expect(result).toHaveLength(1); // Still one array element
		expect(result[0].length).toBeGreaterThan(5); // But contains tokens from both sentences
		
		// Verify tokens from both sentences are present
		const normals = result[0].map(t => t.normal);
		expect(normals).toContain('hello');
		expect(normals).toContain('world');
		expect(normals).toContain('this');
		expect(normals).toContain('test');
	});
});

// ===== Integration Tests for HTTP Worker =====

describe('Worker HTTP Handler', () => {
	it('should respond with 200 for valid POST request', async () => {
		const response = await SELF.fetch('http://example.com', {
			method: 'POST',
			headers: { 'Content-Type': 'application/json' },
			body: JSON.stringify({ sentences: ['Hello world'] }),
		});
		
		expect(response.status).toBe(200);
		expect(response.headers.get('Content-Type')).toBe('application/json');
		expect(response.headers.get('Access-Control-Allow-Origin')).toBe('*');
		
		const data = await response.json() as any;
		expect(data.results).toBeDefined();
		expect(data.results).toHaveLength(1);
		expect(data.results[0].length).toBeGreaterThan(0);
	});

	it('should handle OPTIONS request (CORS preflight)', async () => {
		const response = await SELF.fetch('http://example.com', {
			method: 'OPTIONS',
		});
		
		expect(response.status).toBe(200);
		expect(response.headers.get('Access-Control-Allow-Origin')).toBe('*');
		expect(response.headers.get('Access-Control-Allow-Methods')).toBe('POST, OPTIONS');
	});

	it('should return 405 for non-POST methods', async () => {
		const response = await SELF.fetch('http://example.com', {
			method: 'GET',
		});
		
		expect(response.status).toBe(405);
		const data = await response.json() as any;
		expect(data.error).toBeDefined();
		expect(data.error).toContain('Method not allowed');
	});

	it('should return 400 for missing sentences field', async () => {
		const response = await SELF.fetch('http://example.com', {
			method: 'POST',
			headers: { 'Content-Type': 'application/json' },
			body: JSON.stringify({}),
		});
		
		expect(response.status).toBe(400);
		const data = await response.json() as any;
		expect(data.error).toBeDefined();
		expect(data.error).toContain('sentences');
	});

	it('should return 400 for non-array sentences field', async () => {
		const response = await SELF.fetch('http://example.com', {
			method: 'POST',
			headers: { 'Content-Type': 'application/json' },
			body: JSON.stringify({ sentences: 'not an array' }),
		});
		
		expect(response.status).toBe(400);
		const data = await response.json() as any;
		expect(data.error).toBeDefined();
		expect(data.error).toContain('array');
	});

	it('should return 400 for too many sentences', async () => {
		const tooManySentences = Array(101).fill('Test sentence.');
		const response = await SELF.fetch('http://example.com', {
			method: 'POST',
			headers: { 'Content-Type': 'application/json' },
			body: JSON.stringify({ sentences: tooManySentences }),
		});
		
		expect(response.status).toBe(400);
		const data = await response.json() as any;
		expect(data.error).toBeDefined();
		expect(data.error).toContain('Too many sentences');
	});

	it('should return 400 for sentence that is too long', async () => {
		const longSentence = 'a'.repeat(10001);
		const response = await SELF.fetch('http://example.com', {
			method: 'POST',
			headers: { 'Content-Type': 'application/json' },
			body: JSON.stringify({ sentences: [longSentence] }),
		});
		
		expect(response.status).toBe(400);
		const data = await response.json() as any;
		expect(data.error).toBeDefined();
		expect(data.error).toContain('too long');
	});

	it('should return 400 for invalid JSON', async () => {
		const response = await SELF.fetch('http://example.com', {
			method: 'POST',
			headers: { 'Content-Type': 'application/json' },
			body: 'invalid json',
		});
		
		expect(response.status).toBe(400);
		const data = await response.json() as any;
		expect(data.error).toBeDefined();
	});

	it('should process multiple sentences correctly', async () => {
		const response = await SELF.fetch('http://example.com', {
			method: 'POST',
			headers: { 'Content-Type': 'application/json' },
			body: JSON.stringify({ 
				sentences: [
					'I love programming.',
					'The cat sleeps.',
					'Hello world!'
				] 
			}),
		});
		
		expect(response.status).toBe(200);
		const data = await response.json() as any;
		expect(data.results).toHaveLength(3);
		
		// Verify each result has tokens
		data.results.forEach((tokens: any[]) => {
			expect(tokens.length).toBeGreaterThan(0);
			tokens.forEach((token: any) => {
				expect(token.text).toBeDefined();
				expect(token.normal).toBeDefined();
				expect(token.tags).toBeDefined();
				expect(Array.isArray(token.tags)).toBe(true);
			});
		});
	});
});

