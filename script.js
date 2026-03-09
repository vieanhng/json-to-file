document.addEventListener('DOMContentLoaded', () => {
    const jsonInput = document.getElementById('json-input');
    const fileUpload = document.getElementById('file-upload');
    const outputSection = document.getElementById('output-section');
    const errorMsg = document.getElementById('error-msg');
    const dataStats = document.getElementById('data-stats');
    const downloadBtn = document.getElementById('download-btn');
    const downloadCsvBtn = document.getElementById('download-csv-btn');
    const tableHead = document.getElementById('table-head');
    const tableBody = document.getElementById('table-body');
    const showMoreContainer = document.getElementById('show-more-container');
    const showMoreBtn = document.getElementById('show-more-btn');
    const footerNote = document.getElementById('footer-note');

    let debounceTimer;
    let currentData = [];
    let previewLimit = 5;
    let extractedListName = 'data';

    // Xây dựng tên file download
    function getFilename(extension) {
        const date = new Date();
        const pad = (n) => n.toString().padStart(2, '0');
        const formattedDate = `${date.getFullYear()}${pad(date.getMonth() + 1)}${pad(date.getDate())}_${pad(date.getHours())}${pad(date.getMinutes())}${pad(date.getSeconds())}`;
        return `${extractedListName}_${formattedDate}.${extension}`;
    }

    // Helper: Flatten Object
    function flattenObject(ob, prefix = '') {
        const toReturn = {};
        for (const i in ob) {
            if (!ob.hasOwnProperty(i)) continue;

            const key = prefix ? prefix + '.' + i : i;

            if (typeof ob[i] === 'object' && ob[i] !== null) {
                if (Array.isArray(ob[i])) {
                    const isPrimitive = ob[i].every(item => typeof item !== 'object' && item !== null);
                    if (isPrimitive) {
                        toReturn[key] = ob[i].join(', ');
                    } else {
                        Object.assign(toReturn, flattenObject(ob[i], key));
                    }
                } else {
                    Object.assign(toReturn, flattenObject(ob[i], key));
                }
            } else {
                toReturn[key] = ob[i];
            }
        }
        return toReturn;
    }

    // Process JSON Function
    function processJSON(jsonString) {
        if (!jsonString.trim()) {
            outputSection.classList.remove('visible');
            errorMsg.style.display = 'none';
            return;
        }

        try {
            let parsed = JSON.parse(jsonString);

            // Tự động nhận diện và ưu tiên trích xuất danh sách (array) như 'record', 'records', 'data', v.v.
            function extractMainArray(data) {
                if (Array.isArray(data)) return { array: data, key: 'data' };

                let bestArray = null;
                let bestKey = 'data';
                let foundTargetKey = false;

                // Các từ khóa thường chứa array dữ liệu
                const targetKeys = ['record', 'records', 'data', 'items', 'list', 'results', 'rows'];

                function search(obj, currentKey = '') {
                    if (typeof obj !== 'object' || obj === null) return;

                    if (Array.isArray(obj)) {
                        const isTarget = currentKey && targetKeys.includes(currentKey.toLowerCase());

                        if (isTarget) {
                            bestArray = obj;
                            bestKey = currentKey;
                            foundTargetKey = true;
                        } else if (!foundTargetKey && (!bestArray || obj.length > bestArray.length)) {
                            // Cập nhật array dài nhất nếu chưa tìm thấy key ưu tiên
                            bestArray = obj;
                            bestKey = currentKey || 'data';
                        }
                        return;
                    }

                    for (const key in obj) {
                        if (Object.prototype.hasOwnProperty.call(obj, key)) {
                            search(obj[key], key);
                            // Ưu tiên dừng sớm nếu đã tìm được đúng mảng trong danh sách target
                            if (foundTargetKey) return;
                        }
                    }
                }

                search(data);

                return bestArray && bestArray.length > 0 ? { array: bestArray, key: bestKey } : { array: [data], key: 'data' };
            }

            const extracted = extractMainArray(parsed);
            parsed = extracted.array;
            extractedListName = extracted.key || 'data';

            // Flatten data
            currentData = parsed.map(item => flattenObject(item));

            // Reset preview limit when new data comes
            previewLimit = 5;

            renderTable();
            errorMsg.style.display = 'none';
            outputSection.classList.add('visible');
        } catch (e) {
            errorMsg.textContent = 'Invalid JSON: ' + e.message;
            errorMsg.style.display = 'block';
            outputSection.classList.remove('visible');
        }
    }

    // Render Table Preview
    function renderTable() {
        if (currentData.length === 0) return;

        // Extract all unique headers
        const keys = Array.from(new Set(currentData.flatMap(Object.keys)));

        // Render Header
        tableHead.innerHTML = `<tr><th>#</th>${keys.map(key => `<th>${escapeHTML(key)}</th>`).join('')}</tr>`;

        // Render Body 
        const previewData = currentData.slice(0, previewLimit);
        tableBody.innerHTML = previewData.map((row, index) => {
            return `<tr><td style="font-weight: bold; color: var(--text-secondary);">${index + 1}</td>${keys.map(key => {
                const val = row[key];
                return `<td class="${getValueClass(val)}">${formatValue(val)}</td>`;
            }).join('')}</tr>`;
        }).join('');

        // Update Stats text
        dataStats.textContent = `Previewing ${previewData.length} of ${currentData.length} row${currentData.length > 1 ? 's' : ''}`;

        // Show/Hide 'Show All Rows' button
        if (currentData.length > previewLimit) {
            showMoreContainer.style.display = 'block';
            footerNote.style.display = 'none';
        } else {
            showMoreContainer.style.display = 'none';
            if (currentData.length > 0) {
                footerNote.textContent = "* Showing all available rows.";
                footerNote.style.display = 'block';
            }
        }
    }

    // Formatting utilities
    function escapeHTML(str) {
        if (str === null || str === undefined) return '';
        return String(str)
            .replace(/&/g, "&amp;")
            .replace(/</g, "&lt;")
            .replace(/>/g, "&gt;")
            .replace(/"/g, "&quot;")
            .replace(/'/g, "&#039;");
    }

    function formatValue(val) {
        if (val === null || val === undefined) return 'null';
        if (typeof val === 'string' && val.length > 50) return escapeHTML(val.substring(0, 47) + '...');
        return escapeHTML(String(val));
    }

    function getValueClass(val) {
        if (val === null || val === undefined) return 'null-val';
        if (typeof val === 'number') return 'num-val';
        if (typeof val === 'boolean') return 'bool-val';
        return 'str-val';
    }

    // Event Listeners
    jsonInput.addEventListener('input', (e) => {
        clearTimeout(debounceTimer);
        debounceTimer = setTimeout(() => {
            processJSON(e.target.value);
        }, 500);
    });

    showMoreBtn.addEventListener('click', () => {
        previewLimit = currentData.length;
        renderTable();
    });

    fileUpload.addEventListener('change', (e) => {
        const file = e.target.files[0];
        if (!file) return;

        const reader = new FileReader();
        reader.onload = (event) => {
            jsonInput.value = event.target.result;
            processJSON(event.target.result);
        };
        reader.readAsText(file);
    });

    downloadBtn.addEventListener('click', () => {
        if (currentData.length === 0) return;

        // Use SheetJS to create Excel
        const worksheet = XLSX.utils.json_to_sheet(currentData);
        const workbook = XLSX.utils.book_new();
        XLSX.utils.book_append_sheet(workbook, worksheet, "Data");

        // Generate and download
        XLSX.writeFile(workbook, getFilename("xlsx"));
    });

    downloadCsvBtn.addEventListener('click', () => {
        if (currentData.length === 0) return;

        // Use SheetJS to create CSV
        const worksheet = XLSX.utils.json_to_sheet(currentData);
        const csv = XLSX.utils.sheet_to_csv(worksheet);

        // Create a Blob and trigger download
        const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
        const link = document.createElement("a");
        const url = URL.createObjectURL(blob);
        link.setAttribute("href", url);
        link.setAttribute("download", getFilename("csv"));
        link.style.visibility = 'hidden';
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
    });

    // Auto-process initial placeholder if it exists on load
    if (jsonInput.value.trim().length > 0) {
        processJSON(jsonInput.value);
    }
});
