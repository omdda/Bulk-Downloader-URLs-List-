# Bulk Downloader (URLs List)


A Chrome Extension that allows you to paste multiple URLs and download them all using your current browser session (with cookies). You can also compress all files into one ZIP file.


## ✨ Features
- Bulk paste URLs and download them with one click.
- Control concurrent downloads (Concurrency).
- Adjustable delay between starts (Delay).
- Remove duplicate URLs automatically.
- ZIP mode: Fetches and compresses all files into a single ZIP.
- Uses your current Chrome cookies/session for authenticated downloads.


## ⚙️ Installation (Developer Mode)
1. Open `chrome://extensions/` in Chrome.
2. Enable **Developer Mode**.
3. Click **Load unpacked** and select this folder.
4. Open the extension popup and paste your URLs.
5. Optionally enable **Zip all into one file** to get one ZIP.


## 📋 Permissions
- **downloads**: to start and manage downloads.
- **storage**: to store your settings.
- **<all_urls>**: to allow downloads from any domain.


## 🧑‍💻 Developer
**Author:** Emad Mohammed
**Company:** Aeen IT Solutions
**Website:** [https://aeen.sa](https://aeen.sa)


## 📝 Contributing
Pull requests are welcome! If you find a bug or want to add a feature, feel free to open an issue.


## 📂 Folder Structure
```
Bulk Downloader/
├── manifest.json
├── inc/
│ ├── css/
│ │ └── style.css
│ ├── icons/
│ │ └── BulkDownloader.png
│ └── js/
│ └── jszip.min.js
│ └── popup.js
│ └── service_worker.js
├── popup.html
├── README.md
├── LICENSE
└── options.html
```