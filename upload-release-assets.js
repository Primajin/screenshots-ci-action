/* eslint-disable no-await-in-loop -- release uploads are intentionally sequential */
/* eslint-disable camelcase -- GitHub's REST API uses snake_case */
import {promises as fs} from 'node:fs';
import {readImageSize} from './image-size.js';

async function uploadReleaseAssets(octokit, {owner, repo, releaseId}, files, directory) {
	const ISOTime = new Date().toISOString();
	const uploaded = [];
	for (const fileName of files) {
		const data = await fs.readFile(`${directory}${fileName}`);
		let result;
		try {
			result = await octokit.rest.repos.uploadReleaseAsset({
				owner,
				repo,
				release_id: releaseId,
				name: `${ISOTime}-${fileName}`,
				data,
			});
		} catch (error) {
			throw new Error(`Failed to upload: ${fileName}: ${error.message}`, {cause: error});
		}

		if (!result.data.browser_download_url) {
			throw new Error(`Failed to upload: ${fileName}: the response did not include a browser download URL.`);
		}

		uploaded.push({
			fileName,
			name: `${ISOTime}-${fileName}`,
			url: result.data.browser_download_url,
			bytes: data.length,
			...readImageSize(data),
		});
	}

	return uploaded;
}

export {uploadReleaseAssets};
