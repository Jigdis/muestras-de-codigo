import {test} from "node:test";
import assert from "node:assert/strict";
import {bucketize} from "./bucketize.ts";
const points=[{at:"2026-01-15T12:05:01.000Z", value:240},{at:"2026-01-15T12:01:00.000Z",value:103.33},{at:"2026-01-15T12:02:00.000Z",value:100}];
test("ordena y agrega por inicio de ventana sin perder el recuento",()=>assert.deepEqual(bucketize(points,5),[{at:"2026-01-15T12:00:00.000Z",value:101.67,samples:2},{at:"2026-01-15T12:05:00.000Z",value:240,samples:1}]));
test("sin agregación cada observación conserva su valor",()=>assert.deepEqual(bucketize(points,0),points.map(p=>({...p,samples:1}))));
