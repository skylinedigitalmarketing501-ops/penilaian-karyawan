import test from 'node:test';import assert from 'node:assert/strict';import{calculate,classify}from'../lib/scoring.js';
const aspects=[{code:'A',name:'A',weight:70},{code:'B',name:'B',weight:30}];const indicators=[{code:'A01',aspectCode:'A'},{code:'A02',aspectCode:'A'},{code:'B01',aspectCode:'B'}];
test('score 3 maps to 60',()=>{const r=calculate({A01:3,A02:3,B01:3},aspects,indicators);assert.equal(r.total,60);assert.equal(r.complete,true)});
test('weights correctly aggregate score',()=>assert.equal(calculate({A01:5,A02:5,B01:1},aspects,indicators).total,76));
test('NA reweights whole unavailable aspect',()=>assert.equal(calculate({A01:5,A02:5,B01:'NA'},aspects,indicators).total,100));
test('missing indicator is incomplete',()=>assert.equal(calculate({A01:3,B01:3},aspects,indicators).complete,false));
test('classifies exact thresholds',()=>{assert.equal(classify(90)[0],'A');assert.equal(classify(80)[0],'B');assert.equal(classify(60)[0],'C')});
