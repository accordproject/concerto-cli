/*
 * Licensed under the Apache License, Version 2.0 (the "License");
 * you may not use this file except in compliance with the License.
 * You may obtain a copy of the License at
 *
 * http://www.apache.org/licenses/LICENSE-2.0
 *
 * Unless required by applicable law or agreed to in writing, software
 * distributed under the License is distributed on an "AS IS" BASIS,
 * WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
 * See the License for the specific language governing permissions and
 * limitations under the License.
 */

'use strict';

const chai = require('chai');
const expect = chai.expect;
const path = require('path');
const { spawnSync } = require('child_process');
const tmp = require('tmp-promise');

const cli = path.resolve(__dirname, '..', 'index.js');
const model = name => path.resolve(__dirname, 'models', name);
const data = name => path.resolve(__dirname, 'data', name);

describe('concerto-cli exit codes', function () {
    // Each test starts the CLI in a new process
    this.timeout(60000);

    let dir;

    beforeEach(async () => {
        dir = await tmp.dir({ unsafeCleanup: true });
    });

    afterEach(async () => {
        await dir.cleanup();
    });

    const run = args => {
        const result = spawnSync(process.execPath, [cli, ...args], { encoding: 'utf8', cwd: dir.path });
        return { status: result.status, output: result.stdout + result.stderr };
    };

    describe('exits with 1 when the command fails', () => {
        it('validate, for invalid JSON', () => {
            const { status, output } = run(['validate', '--offline', '--model', model('money.cto'), '--input', data('input2.json')]);
            expect(output).to.include('Input is invalid');
            expect(status).to.equal(1);
        });

        it('compile, for an invalid model', () => {
            const { status, output } = run(['compile', '--offline', '--target', 'typescript', '--model', model('typenotfound.cto')]);
            expect(output).to.include('Undeclared type');
            expect(status).to.equal(1);
        });

        it('compile, for an unknown target', () => {
            const { status, output } = run(['compile', '--offline', '--target', 'go', '--model', model('money.cto')]);
            expect(output).to.include('Unrecognized target: go');
            expect(status).to.equal(1);
        });
    });

    describe('exits with 0 when the command succeeds', () => {
        it('validate', () => {
            const { status, output } = run(['validate', '--offline', '--model', model('money.cto'), '--input', data('input1.json')]);
            expect(output).to.include('Input is valid');
            expect(status).to.equal(0);
        });

        it('lint, even when it finds issues', () => {
            const { status, output } = run(['lint', '--model', model('person.cto'), '--ruleset', 'default']);
            expect(output).to.include('issue(s) found');
            expect(status).to.equal(0);
        });
    });
});
