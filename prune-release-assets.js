/* eslint-disable no-await-in-loop -- release assets are intentionally deleted sequentially */
/* eslint-disable camelcase -- GitHub's REST API uses snake_case */
function resolveAssetPruningOptions({maxAssets = '999', maxAgeDays = ''}) {
	const options = {};

	if (maxAssets !== '') {
		if (!/^\d+$/v.test(maxAssets) || Number(maxAssets) < 1 || Number(maxAssets) > 999) {
			throw new Error(`Invalid max-assets "${maxAssets}": expected a whole number from 1 to 999.`);
		}

		options.maxAssets = Number(maxAssets);
	}

	if (maxAgeDays !== '') {
		if (!/^\d+$/v.test(maxAgeDays) || !Number.isSafeInteger(Number(maxAgeDays))) {
			throw new Error(`Invalid max-asset-age-days "${maxAgeDays}": expected a non-negative whole number.`);
		}

		options.maxAgeDays = Number(maxAgeDays);
	}

	return options;
}

async function pruneReleaseAssets(octokit, {owner, repo, releaseId}, uploadCount, {maxAssets, maxAgeDays} = {}) {
	const targetCount = maxAssets ?? 999;
	if (uploadCount > targetCount) {
		throw new Error(`Cannot upload ${uploadCount} release assets: max-assets is ${targetCount}.`);
	}

	const assets = await octokit.paginate(octokit.rest.repos.listReleaseAssets, {
		owner,
		repo,
		release_id: releaseId,
		per_page: 100,
	});

	const expired = new Set();
	if (maxAgeDays !== undefined) {
		const cutoff = Date.now() - (maxAgeDays * 24 * 60 * 60 * 1000);
		for (const asset of assets) {
			const createdAt = Date.parse(asset.created_at);
			if (!Number.isFinite(createdAt)) {
				throw new TypeError(`Cannot determine the age of release asset ${asset.id}: invalid created_at value.`);
			}

			if (createdAt < cutoff) {
				expired.add(asset.id);
			}
		}
	}

	const remaining = assets.filter(asset => !expired.has(asset.id));
	const excess = Math.max(0, remaining.length + uploadCount - targetCount);
	const oldestFirst = remaining.toSorted((a, b) => Date.parse(a.created_at) - Date.parse(b.created_at));
	const toDelete = [...expired, ...oldestFirst.slice(0, excess).map(asset => asset.id)];

	for (const assetId of toDelete) {
		await octokit.rest.repos.deleteReleaseAsset({owner, repo, asset_id: assetId});
	}

	if (toDelete.length > 0) {
		console.log(`Pruned ${toDelete.length} release asset${toDelete.length === 1 ? '' : 's'}.`);
	}
}

export {pruneReleaseAssets, resolveAssetPruningOptions};
