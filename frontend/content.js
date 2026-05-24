// content.js - Runs inside the active web page (e.g., Gmail, Slack web interface)
function getPageContent() {
  // 1. Extract main text content from the page body
  // We limit the size (5000 chars) for performance, ensuring the API is not overloaded.
  let text = document.body.innerText.substring(0, 5000); 
  
  // 2. Extract all unique URLs for link reputation checks
  // Queries all <a> tags and maps their href attributes.
  let urls = Array.from(document.querySelectorAll('a')).map(a => a.href);
  // Uses a Set to ensure only unique links are processed, improving efficiency.
  let uniqueUrls = [...new Set(urls)];

  // 3. Send content to the background script (background.js) for API processing
  // This uses the Chrome runtime API to securely pass data between the content script and the extension's service worker.
  chrome.runtime.sendMessage({
    action: "content_fetched",
    text: text,
    // Join URLs into a single comma-separated string for easy transfer to the Python API
    urls: uniqueUrls.join(',') 
  });
}

// Listener: Allows the popup (popup.js) to trigger a new scan
// This is triggered when the user clicks the "Force Scan Page" button.
chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
    if (message.action === "request_scan") {
        // Execute the data extraction function
        getPageContent();
        
        // Respond to the sender (popup.js) to confirm the message was received
        sendResponse({success: true});
    }
});