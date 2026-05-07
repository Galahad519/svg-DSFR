const DETECT = {
    MINOR: ['#e1000f', '#ff0000', '#c9191e'],
    DECO: ['#ececff', '#ececfe', '#dbeeff', '#e0e0f0', '#ffffff', '#f0f0f0', 'white']
};

let originalDoc = null;
let foundColors = {};

const dropZone = document.getElementById('dropZone');
const fileInput = document.getElementById('fileInput');

// DOM Elements pour l'affichage conditionnel
const areaDrop = document.getElementById('dropZone');
const areaMap = document.getElementById('colorMappingArea');
const areaResult = document.getElementById('resultArea');
const mainHeader = document.getElementById('mainHeader');

// Gestion Drag & Drop
dropZone.addEventListener('click', (e) => {
    if (e.target.tagName !== 'BUTTON') fileInput.click();
});
dropZone.addEventListener('dragover', (e) => { e.preventDefault(); dropZone.classList.add('dragover'); });
dropZone.addEventListener('dragleave', () => dropZone.classList.remove('dragover'));
dropZone.addEventListener('drop', (e) => { e.preventDefault(); dropZone.classList.remove('dragover'); handleFiles(e.dataTransfer.files); });
fileInput.addEventListener('change', (e) => handleFiles(e.target.files));

// Gestion de l'interrupteur Mode Sombre (Aperçu)
document.addEventListener('DOMContentLoaded', () => {
    const toggleDarkMode = document.getElementById('toggle-dark-mode');
    if (toggleDarkMode) {
        toggleDarkMode.addEventListener('change', (e) => {
            const previewContainer = document.querySelector('.preview-svg-container');
            if (e.target.checked) {
                previewContainer.classList.add('dark-theme-preview');
            } else {
                previewContainer.classList.remove('dark-theme-preview');
            }
        });
    }
});

function handleFiles(files) {
    if (files.length === 0) return;

    // On cache le résultat s'il y en avait un, et on affiche le mapping
    areaResult.style.display = 'none';
    areaDrop.style.display = 'none';
    mainHeader.style.display = 'none';

    const reader = new FileReader();
    reader.onload = (e) => analyzeSVG(e.target.result);
    reader.readAsText(files[0]);
}

// Fonction d'analyse revenue à une version robuste
function analyzeSVG(svgContent) {
    const parser = new DOMParser();
    originalDoc = parser.parseFromString(svgContent, 'image/svg+xml');
    foundColors = {};

    const shapes = originalDoc.querySelectorAll('path, rect, circle, ellipse, line, polyline, polygon');
    if (shapes.length === 0) {
        alert("Aucune forme trouvée dans ce SVG.");
        resetTool();
        return;
    }

    shapes.forEach((shape, index) => {
        const tempId = 'dsfr_temp_' + index;
        shape.setAttribute('data-temp-id', tempId);

        // 1. Cherche le fill direct
        let color = shape.getAttribute('fill') || shape.style.fill;

        // 2. Si pas de fill, cherche dans le groupe parent
        if (!color || color === 'none') {
            const parent = shape.closest('[fill], [style*="fill"]');
            if (parent) color = parent.getAttribute('fill') || parent.style.fill;
        }

        // 3. Cas spécifique : icône tracée avec des contours (stroke) au lieu de remplissage
        if (!color || color === 'none') {
            let stroke = shape.getAttribute('stroke') || shape.style.stroke;
            if (stroke && stroke !== 'none') color = stroke;
        }

        // Nettoyage de la couleur trouvée
        if (!color || color === 'none') color = "none";
        else color = color.trim().toLowerCase();

        if (!foundColors[color]) foundColors[color] = [];
        foundColors[color].push(tempId);
    });

    displayColorMapper();
}

function displayColorMapper() {
    const listDiv = document.getElementById('colorList');
    listDiv.innerHTML = '';

    const badgeConfig = {
        major: { label: 'Major', icon: 'fr-icon-flashlight-fill', cssClass: 'badge-detect-major' },
        minor: { label: 'Minor', icon: 'fr-icon-alert-fill', cssClass: 'badge-detect-minor' },
        decorative: { label: 'Decorative', icon: 'fr-icon-paint-fill', cssClass: 'badge-detect-decorative' }
    };

    Object.keys(foundColors).forEach(color => {
        const count = foundColors[color].length;
        let defaultSelect = 'major';
        if (color === 'none') defaultSelect = 'major';
        else if (DETECT.MINOR.some(c => color.includes(c))) defaultSelect = 'minor';
        else if (DETECT.DECO.some(c => color.includes(c))) defaultSelect = 'decorative';

        let bgPreview = color === 'none' ? 'transparent' : color;
        const badge = badgeConfig[defaultSelect];

        const row = document.createElement('div');
        row.className = 'color-mapping-row';

        row.innerHTML = `
            <div style="display:flex; align-items:center; flex-grow:1; gap: 0.75rem;">
                <div class="color-preview-box" style="background-color:${bgPreview};"></div>
                <div style="flex-grow:1;">
                    <p class="fr-text--md fr-mb-0" style="font-family:monospace; font-weight:bold;">${color.toUpperCase()}</p>
                    <p class="fr-text--xs fr-mb-0 text-mention-grey">${count} élément(s)</p>
                </div>
                <span class="badge-detect ${badge.cssClass}">
                    <span class="${badge.icon}" aria-hidden="true"></span>
                    ${badge.label}
                </span>
            </div>
            <div class="fr-select-group fr-mb-0" style="width:250px;">
                <select class="fr-select" id="select_${color.replace(/[^a-z0-9]/gi, '_')}" data-color="${color}">
                    <option value="major" ${defaultSelect === 'major' ? 'selected' : ''}>Major (Bleu Foncé)</option>
                    <option value="minor" ${defaultSelect === 'minor' ? 'selected' : ''}>Minor (Rouge)</option>
                    <option value="decorative" ${defaultSelect === 'decorative' ? 'selected' : ''}>Decorative (Bleu Clair)</option>
                    <option value="ignore">Ignorer (Supprimer)</option>
                </select>
            </div>
        `;
        listDiv.appendChild(row);
    });

    areaMap.style.display = 'block';
}

function generateFinalSVG() {
    let buckets = { major: "", minor: "", decorative: "" };

    Object.keys(foundColors).forEach(color => {
        const selectId = 'select_' + color.replace(/[^a-z0-9]/gi, '_');
        const choice = document.getElementById(selectId).value;
        if (choice === 'ignore') return;

        foundColors[color].forEach(id => {
            const originalShape = originalDoc.querySelector(`[data-temp-id="${id}"]`);
            if (originalShape) {
                const clone = originalShape.cloneNode(true);
                // Application stricte de la règle DSFR : suppression de toutes les couleurs en dur
                ['id', 'class', 'fill', 'stroke', 'style', 'data-temp-id', 'transform'].forEach(attr => clone.removeAttribute(attr));
                buckets[choice] += "    " + new XMLSerializer().serializeToString(clone) + "\n";
            }
        });
    });

    // Construction du SVG final selon le template strict de la documentation DSFR
    const finalString = `<svg width="80px" height="80px" viewBox="0 0 80 80" xmlns="http://www.w3.org/2000/svg">
  <style>
    .fr-artwork-decorative { fill: var(--artwork-decorative-blue-france, #ECECFF); }
    .fr-artwork-minor { fill: var(--artwork-minor-red-marianne, #E1000F); }
    .fr-artwork-major { fill: var(--artwork-major-blue-france, #000091); }
  </style>
  <symbol id="artwork-decorative">\n${buckets.decorative}  </symbol>
  <symbol id="artwork-minor">\n${buckets.minor}  </symbol>
  <symbol id="artwork-major">\n${buckets.major}  </symbol>
  <use class="fr-artwork-decorative" href="#artwork-decorative"/>
  <use class="fr-artwork-minor" href="#artwork-minor"/>
  <use class="fr-artwork-major" href="#artwork-major"/>
</svg>`;

    document.getElementById('outputCode').value = finalString;
    document.getElementById('svgPreview').innerHTML = finalString;

    // Réinitialiser le toggle mode sombre
    const toggleDarkMode = document.getElementById('toggle-dark-mode');
    if (toggleDarkMode) {
        toggleDarkMode.checked = false;
        document.querySelector('.preview-svg-container').classList.remove('dark-theme-preview');
    }

    // Affichage des résultats
    areaMap.style.display = 'none';
    areaResult.style.display = 'block';
}

function resetTool() {
    areaResult.style.display = 'none';
    areaMap.style.display = 'none';
    areaDrop.style.display = 'block';
    mainHeader.style.display = 'block';
    fileInput.value = '';
}

function downloadSVG() {
    const blob = new Blob([document.getElementById('outputCode').value], { type: "image/svg+xml" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = "pictogramme-dsfr.svg";
    document.body.appendChild(a); a.click(); document.body.removeChild(a);
}

function copyToClipboard() {
    const outputCode = document.getElementById('outputCode');
    outputCode.select();
    document.execCommand('copy');

    // Feedback visuel
    const btn = document.querySelector('button[onclick="copyToClipboard()"]');
    const originalContent = btn.innerHTML;
    btn.innerHTML = '<span class="fr-icon-checkbox-circle-line" aria-hidden="true" style="color: green;"></span>';
    setTimeout(() => {
        btn.innerHTML = originalContent;
    }, 1500);
}