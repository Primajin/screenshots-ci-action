/* eslint-disable camelcase -- GitHub's REST API uses snake_case */
import {mkdtemp, writeFile} from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import {
	describe,
	expect,
	test,
	vi,
} from 'vitest';
import {uploadReleaseAssets} from './upload-release-assets.js';

describe('uploadReleaseAssets', () => {
	test('returns every uploaded asset', async () => {
		const directory = `${await mkdtemp(path.join(os.tmpdir(), 'release-assets-'))}/`;
		await writeFile(`${directory}first.png`, 'first');
		await writeFile(`${directory}second.png`, 'second');
		const uploadReleaseAsset = vi.fn(async ({name}) => ({
			data: {browser_download_url: `https://example.com/${name}`},
		}));

		const uploaded = await uploadReleaseAssets(
			{rest: {repos: {uploadReleaseAsset}}},
			{owner: 'owner', repo: 'repo', releaseId: '123'},
			['first.png', 'second.png'],
			directory,
		);

		expect(uploaded).toHaveLength(2);
		expect(uploaded.map(({fileName}) => fileName)).toEqual(['first.png', 'second.png']);
		expect(uploadReleaseAsset).toHaveBeenCalledTimes(2);
	});

	test('throws when a release asset upload fails', async () => {
		const directory = `${await mkdtemp(path.join(os.tmpdir(), 'release-assets-'))}/`;
		await writeFile(`${directory}first.png`, 'first');
		await writeFile(`${directory}second.png`, 'second');
		const uploadReleaseAsset = vi.fn()
			.mockResolvedValueOnce({data: {browser_download_url: 'https://example.com/first.png'}})
			.mockRejectedValueOnce(new Error('release asset limit reached'));

		await expect(uploadReleaseAssets(
			{rest: {repos: {uploadReleaseAsset}}},
			{owner: 'owner', repo: 'repo', releaseId: '123'},
			['first.png', 'second.png'],
			directory,
		)).rejects.toThrow('Failed to upload: second.png: release asset limit reached');
		expect(uploadReleaseAsset).toHaveBeenCalledTimes(2);
	});

	test('throws when the upload response has no download URL', async () => {
		const directory = `${await mkdtemp(path.join(os.tmpdir(), 'release-assets-'))}/`;
		await writeFile(`${directory}first.png`, 'first');
		const uploadReleaseAsset = vi.fn(async () => ({data: {}}));

		await expect(uploadReleaseAssets(
			{rest: {repos: {uploadReleaseAsset}}},
			{owner: 'owner', repo: 'repo', releaseId: '123'},
			['first.png'],
			directory,
		)).rejects.toThrow('Failed to upload: first.png: the response did not include a browser download URL.');
	});
});
