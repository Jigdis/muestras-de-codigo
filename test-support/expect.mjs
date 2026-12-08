import assert from "node:assert/strict";
export {describe,it} from "node:test";
const partial = Symbol("contains items");
export function expect(actual, invert=false) {
  function check(ok) { assert.equal(Boolean(ok), !invert); }
  const methods={
    toBe: expected=>invert?assert.notStrictEqual(actual,expected):assert.strictEqual(actual,expected),
    toEqual(expected){ if(expected?.[partial]) {for(const item of expected[partial])check(actual.includes(item));} else assert.deepStrictEqual(actual,expected); },
    toContain: expected=>check(actual.includes(expected)),
    toHaveLength: expected=>check(actual.length===expected),
    toBeUndefined: ()=>check(actual===undefined),
    toBeGreaterThan: expected=>check(actual>expected),
    toThrow: expected=>assert.throws(actual,expected),
    rejects:{toThrow: expected=>assert.rejects(actual,expected)},
    get not(){return expect(actual,!invert);},
  }; return methods;
}
expect.arrayContaining = items => ({[partial]:items});
