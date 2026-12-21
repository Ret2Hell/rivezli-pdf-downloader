// Receives download requests from the content script and saves the file
// through Chrome's downloads API so it gets a proper file name.
chrome.runtime.onMessage.addListener((msg, _sender, sendResponse) => {
  if (msg?.type !== "download-pdf") return;

  const url = `https://drive.google.com/uc?export=download&id=${encodeURIComponent(msg.fileId)}`;

  chrome.downloads.download(
    { url, filename: msg.filename, conflictAction: "uniquify", saveAs: !!msg.saveAs },
    (downloadId) => {
      if (chrome.runtime.lastError || downloadId === undefined) {
        // Fall back to opening the Drive link in a tab.
        chrome.tabs.create({ url });
        sendResponse({ ok: false, error: chrome.runtime.lastError?.message });
      } else {
        sendResponse({ ok: true, downloadId });
      }
    }
  );
  return true; // keep the message channel open for the async response
});

// If Drive refuses the file (downloads disabled by the owner), Chrome gets an
// HTML page instead of a PDF. Detect that and tell the user.
chrome.downloads.onChanged.addListener(async (delta) => {
  if (!delta.state || delta.state.current !== "complete") return;
  const [item] = await chrome.downloads.search({ id: delta.id });
  if (!item || !/drive\.(usercontent\.)?google\.com/.test(item.finalUrl || item.url)) return;
  if (item.mime && !/pdf|octet-stream/i.test(item.mime)) {
    console.warn("Rivezli PDF Downloader: Drive returned", item.mime, "- downloads may be disabled for this file.");
  }
});
