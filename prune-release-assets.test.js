/* eslint-disable camelcase -- GitHub's REST API uses snake_case */
import {
	describe,
	expect,
	test,
	vi,
} from 'vitest';
import {pruneReleaseAssets, resolveAssetPruningOptions} from './prune-release-assets.js';

const release = {owner: 'owner', repo: 'repo', releaseId: '123'};

function createOctokit(assets) {
	const deleteReleaseAsset = vi.fn();
	const listReleaseAssets = vi.fn();
	const paginate = vi.fn(async () => assets);
	return {
		octokit: {
			paginate,
			rest: {repos: {listReleaseAssets, deleteReleaseAsset}},
		},
		deleteReleaseAsset,
		listReleaseAssets,
		paginate,
	};
}

describe('resolveAssetPruningOptions', () => {
	test('parses optional limits', () => {
		expect(resolveAssetPruningOptions({maxAssets: '250', maxAgeDays: '30'}))
			.toEqual({maxAssets: 250, maxAgeDays: 30});
		expect(resolveAssetPruningOptions({})).toEqual({maxAssets: 999});
	});

	test.each(['0', '1000', '1.5', '-1', 'abc'])('rejects invalid max-assets %s', maxAssets => {
		expect(() => resolveAssetPruningOptions({maxAssets})).toThrow('whole number from 1 to 999');
	});

	test('rejects invalid max asset ages', () => {
		expect(() => resolveAssetPruningOptions({maxAgeDays: '-1'})).toThrow('non-negative whole number');
		expect(() => resolveAssetPruningOptions({maxAgeDays: '1.5'})).toThrow('non-negative whole number');
	});
});

describe('pruneReleaseAssets', () => {
	test('deletes the oldest assets needed to leave room for the uploads, up to 999', async () => {
		const assets = Array.from({length: 1000}, (_, index) => ({
			id: index + 1,
			created_at: new Date(index * 1000).toISOString(),
		}));
		const {octokit, deleteReleaseAsset, listReleaseAssets, paginate} = createOctokit(assets);

		await pruneReleaseAssets(octokit, release, 2);

		expect(paginate).toHaveBeenCalledWith(listReleaseAssets, {
			owner: release.owner,
			repo: release.repo,
			release_id: release.releaseId,
			per_page: 100,
		});
		expect(deleteReleaseAsset).toHaveBeenCalledTimes(3);
		expect(deleteReleaseAsset).toHaveBeenNthCalledWith(1, {owner: release.owner, repo: release.repo, asset_id: 1});
		expect(deleteReleaseAsset).toHaveBeenNthCalledWith(3, {owner: release.owner, repo: release.repo, asset_id: 3});
	});

	test('deletes expired assets and then applies the configured count limit', async () => {
		const assets = [
			{id: 1, created_at: '2020-01-01T00:00:00Z'},
			{id: 2, created_at: new Date().toISOString()},
			{id: 3, created_at: new Date().toISOString()},
		];
		const {octokit, deleteReleaseAsset} = createOctokit(assets);

		await pruneReleaseAssets(octokit, release, 1, {maxAssets: 2, maxAgeDays: 30});

		expect(deleteReleaseAsset).toHaveBeenCalledTimes(2);
		expect(deleteReleaseAsset).toHaveBeenNthCalledWith(1, {owner: release.owner, repo: release.repo, asset_id: 1});
		expect(deleteReleaseAsset).toHaveBeenNthCalledWith(2, {owner: release.owner, repo: release.repo, asset_id: 2});
	});

	test('does not list or delete assets when this upload cannot fit the configured limit', async () => {
		const {octokit, deleteReleaseAsset, paginate} = createOctokit([]);

		await expect(pruneReleaseAssets(octokit, release, 3, {maxAssets: 2}))
			.rejects.toThrow('Cannot upload 3 release assets: max-assets is 2.');

		expect(paginate).not.toHaveBeenCalled();
		expect(deleteReleaseAsset).not.toHaveBeenCalled();
	});

	test('does nothing when the release is within its count limit', async () => {
		const {octokit, deleteReleaseAsset} = createOctokit([{id: 1, created_at: new Date().toISOString()}]);

		await pruneReleaseAssets(octokit, release, 1, {maxAssets: 2});

		expect(deleteReleaseAsset).not.toHaveBeenCalled();
	});
});
