/**
 * @license
 * Copyright 2026 Google LLC
 *
 * Licensed under the Apache License, Version 2.0 (the "License");
 * you may not use this file except in compliance with the License.
 * You may obtain a copy of the License at
 *
 *     https://www.apache.org/licenses/LICENSE-2.0
 *
 * Unless required by applicable law or agreed to in writing, software
 * distributed under the License is distributed on an "AS IS" BASIS,
 * WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
 * See the License for the specific language governing permissions and
 * limitations under the License.
 */

/**
 * Tab-specific contextual About modal: explains what is in each specific demo
 * (Chest X-ray, Mammography, or Dermatology), how EmbeddingGemma for biomedicine searches it,
 * and full external data/license attributions.
 */

import {h} from './dom.js';
import {state} from './data.js';
import {icon} from './icons.js';
import {modal} from './ui.js';

const extLink = (href, label) => h('a', {href, target: '_blank', rel: 'noopener noreferrer'}, label);

const DEMO_SPECS = {
  cxr: (d, dim) => ({
    tabLabel: 'Chest X-ray',
    title: 'Chest X-ray: Radiograph Similarity Search',
    lead: 'This demonstration shows how a developer can use EmbeddingGemma for biomedicine embeddings to find visually and clinically similar chest radiographs directly from image pixels.',
    archive: '2,737 frontal chest radiographs from the open-access NIH ChestX-ray14 dataset (NIH Clinical Center, U.S. public domain).',
    mechanism: `EmbeddingGemma for biomedicine encodes each chest radiograph directly from image pixels into one ${dim}-dimensional embedding — ranking the remaining 2,736 exams by cosine similarity with zero label supervision.`,
    steps: [
      'Click Select query exam to pick any of the 2,737 NIH ChestX-ray14 radiographs, or press Random query exam to jump to a new query exam.',
      'Select any retrieved chest X-ray below to inspect it full screen or compare it side by side with the query radiograph.',
    ],
    attributions: [
      ['Dataset & primary paper: ', 'NIH ChestX-ray14 (NIH Clinical Center, U.S. public domain). Wang X, Peng Y, Lu L, Lu Z, Bagheri M, Summers RM. ChestX-ray8: Hospital-scale Chest X-ray Database and Benchmarks on Weakly-Supervised Classification and Localization of Common Thorax Diseases. IEEE CVPR 2017, pp. 3462–3471. ', extLink('https://doi.org/10.1109/CVPR.2017.369', 'DOI 10.1109/CVPR.2017.369')],
      ['Adjudicated reference labels (Airspace Opacity, Fracture): ', 'Majkowska A, Mittal S, Steiner DF, et al. Chest Radiograph Interpretation with Deep Learning Models: Assessment with Radiologist-adjudicated Reference Standards and Population-adjusted Evaluation. Radiology 2020;294(2):421–431. ', extLink('https://doi.org/10.1148/radiol.2019191293', 'DOI 10.1148/radiol.2019191293')],
      ['Modifications: ', 'Radiographs were resized and transcoded to WebP for web display; embeddings were computed using EmbeddingGemma for biomedicine.'],
    ],
    cta: 'Explore Chest X-ray',
  }),

  mammo: (d, dim) => ({
    tabLabel: 'Mammography',
    title: 'Mammography: Multi-View Exam & Report Retrieval',
    lead: 'This demonstration shows how a developer can use EmbeddingGemma for biomedicine to find similar mammography exams using either multi-view mammogram images or the written hospital radiology report in one unified embedding space.',
    archive: '191 complete 4-view bilateral mammography exams (764 CC and MLO views) paired with full hospital radiology reports from the open-access CDD-CESM collection on TCIA (CC BY 4.0). Exams include radiologist BI-RADS® assessments (1–6) and breast composition ratings (A–D).',
    mechanism: `EmbeddingGemma for biomedicine encodes either the selected mammographic views (multi-view image search) or the written radiology report (text-based search) into one ${dim}-dimensional exam vector. Use the Images / Report toggle at the top, or click individual views to compare single-view and multi-view retrieval.`,
    steps: [
      'Use the Images / Report toggle (or click individual CC/MLO view tiles or the radiology report card) to search by mammogram views or by report text, or click Select query exam to browse all 191 exams.',
      'Select any retrieved exam below to inspect views full screen, read the full hospital radiology report, or compare side by side with the query exam.',
    ],
    attributions: [
      ['Dataset (CC BY 4.0): ', 'Khaled R, Helal M, Alfarghaly O, Mokhtar O, Elkorany A, El Kassas H, Fahmy A. Categorized Digital Database for Low energy and Subtracted Contrast Enhanced Spectral Mammography images (CDD-CESM). The Cancer Imaging Archive (TCIA), 2021. ', extLink('https://doi.org/10.7937/29kw-ae92', 'DOI 10.7937/29kw-ae92'), ' · License: ', extLink('https://creativecommons.org/licenses/by/4.0/', 'CC BY 4.0')],
      ['Data descriptor paper: ', 'Khaled R, Helal M, Alfarghaly O, Mokhtar O, Elkorany A, El Kassas H, Fahmy A. Categorized contrast enhanced mammography dataset for diagnostic and artificial intelligence research. Scientific Data 2022;9(1):122. ', extLink('https://doi.org/10.1038/s41597-022-01238-0', 'DOI 10.1038/s41597-022-01238-0')],
      ['Repository: ', 'Clark K, Vendt B, Smith K, et al. The Cancer Imaging Archive (TCIA): Maintaining and Operating a Public Information Repository. Journal of Digital Imaging 2013;26(6):1045–1057. ', extLink('https://doi.org/10.1007/s10278-013-9622-7', 'DOI 10.1007/s10278-013-9622-7')],
      ['Modifications & clinical terminology: ', 'Low-energy mammogram views were resized and transcoded to WebP, and hospital reports were formatted into Opinion, Mammography, and Contrast-enhanced sections for display. BI-RADS® assessment categories and breast density descriptors follow the American College of Radiology (ACR) BI-RADS® Atlas (5th ed.).'],
    ],
    cta: 'Explore Mammography',
  }),

  skin: (d, dim) => ({
    tabLabel: 'Dermatology',
    title: 'Dermatology: Multi-Photo & Clinical Context Retrieval',
    lead: 'This demonstration shows how a developer can use EmbeddingGemma for biomedicine to match real-world skin presentations using either multi-photo clinical images or patient-reported presentation text.',
    archive: `${d ? d.skin.counts.cases.toLocaleString() : '1,928'} multi-photo clinical cases from the open-access SCIN v1.0.0 dataset (SCIN Data Use License). Cases include 1 to 3 patient-captured photographs (close-up, angled, and distance shots), body site, symptoms, duration, skin tone (Fitzpatrick I–VI and Monk Skin Tone), and dataset reference labels for inspection.`,
    mechanism: `EmbeddingGemma for biomedicine encodes either the active photographs (multi-photo image search) or the patient-reported presentation (text-based search) into a unified ${dim}-dimensional case representation, ranking the remaining ${d ? (d.skin.counts.cases - 1).toLocaleString() : '1,927'} cases by cosine similarity.`,
    steps: [
      'Use the Photos / Presentation toggle (or click individual photograph tiles or the Reported presentation card) to search by skin photographs or by reported symptoms.',
      'Select any retrieved skin case below to inspect its photos full screen, dataset reference labels, and patient-reported clinical history.',
    ],
    attributions: [
      ['Dataset: ', 'Skin Condition Image Network (SCIN) v1.0.0 (Google Research & Stanford University School of Medicine), released under the SCIN Data Use License. ', extLink('https://github.com/google-research-datasets/scin', 'github.com/google-research-datasets/scin')],
      ['Paper: ', 'Ward A, Li J, Wang J, et al. Creating an Empirical Dermatology Dataset Through Crowdsourcing With Web Search Advertisements. JAMA Network Open 2024;7(11):e2446615. ', extLink('https://doi.org/10.1001/jamanetworkopen.2024.46615', 'DOI 10.1001/jamanetworkopen.2024.46615')],
      ['Skin tone scales & modifications: ', 'Estimated Fitzpatrick Skin Type (Fitzpatrick TB, Arch Dermatol, 1988) and ', extLink('https://skintone.google/', 'Monk Skin Tone Scale'), ' (Monk E, 2019). Photographs were resized and transcoded to WebP for web display.'],
    ],
    cta: 'Explore Dermatology',
  }),
};

/**
 * Opens the contextual About modal tailored to `initialTab` ('cxr' | 'mammo' | 'skin').
 * @param {string=} initialTab
 * @param {function(string)=} onExplore
 */
export function openAbout(initialTab = 'cxr', onExplore = null) {
  const m = state.manifest;
  const d = m ? m.datasets : null;
  const dim = m && m.model ? m.model.embeddingDim : 768;
  let active = DEMO_SPECS[initialTab] ? initialTab : 'cxr';
  let close = () => {};

  const box = h('div', {
    class: 'about-modal',
    id: 'demo-about-modal',
    role: 'dialog',
    'aria-modal': 'true',
    'aria-label': 'About this demo',
  });

  const draw = () => {
    const spec = DEMO_SPECS[active](d, dim);

    const tabSwitch = h('div', {class: 'segmented', style: 'display:inline-flex;width:auto'},
        ['cxr', 'mammo', 'skin'].map((id) => {
          const label = DEMO_SPECS[id](d, dim).tabLabel;
          return h('button', {
            class: active === id ? 'is-active' : '',
            style: 'padding:6px 13px',
            onclick: () => { if (active !== id) { active = id; draw(); } },
          }, label);
        }));

    box.replaceChildren(
        h('div', {class: 'about-head'},
            h('div', {style: 'display:flex;align-items:center;gap:12px;flex-wrap:wrap'},
                h('span', {class: 'about-badge'}, 'Demo guide'),
                tabSwitch),
            h('button', {class: 'btn-icon ghost', id: 'about-close-btn', 'aria-label': 'Close', onclick: () => close()}, icon('close'))),
        h('div', {class: 'about-body'},
            h('div', {class: 'about-hero'},
                h('h2', {class: 'about-title'}, spec.title),
                h('p', {class: 'about-lead'}, spec.lead)),
            h('div', {class: 'about-grid'},
                h('div', {class: 'about-card'},
                    h('h3', {}, 'What is in this demo'),
                    h('p', {}, spec.archive)),
                h('div', {class: 'about-card'},
                    h('h3', {}, 'How EmbeddingGemma for Biomedicine searches it'),
                    h('p', {}, spec.mechanism))),
            h('div', {class: 'about-howto'},
                h('h3', {}, 'How to interact'),
                h('ol', {class: 'about-steps'},
                    spec.steps.map((st, idx) => h('li', {},
                        h('span', {class: 'report-impr-num'}, String(idx + 1)),
                        h('span', {}, st))))),
            h('div', {class: 'about-attr'},
                h('h3', {}, 'Data sources, citations & attributions'),
                h('ul', {class: 'about-attr-list'},
                    ...spec.attributions.map(([label, ...parts]) => h('li', {}, h('strong', {}, label), ...parts)))),
            h('div', {class: 'about-attr'},
                h('h3', {}, 'Demo disclaimer & terms'),
                h('ul', {class: 'about-attr-list'},
                    h('li', {},
                        h('strong', {}, 'Demo disclaimer: '),
                        'This demonstration is for illustrative purposes only and does not represent a finished or approved product. It is not representative of compliance to any regulations or standards for quality, safety, or efficacy. Any real-world application would require additional development, training, and adaptation. The experience highlighted in this demo shows EmbeddingGemma for biomedicine\u2019s baseline capability for the displayed task and is intended to help developers and users explore possible applications and inspire further development. It is not intended to diagnose or suggest treatment of any disease or condition, and should not be used for medical advice.'),
                    h('li', {},
                        h('strong', {}, 'Terms of use: '),
                        'EmbeddingGemma for biomedicine is governed by the ',
                        extLink('https://developers.google.com/health-ai-developer-foundations/terms', 'Health AI Developer Foundations Terms of Use'),
                        '.')))),
        h('div', {class: 'about-foot', style: 'justify-content:flex-end'},
            h('button', {
              class: 'btn-primary',
              id: 'about-explore-btn',
              onclick: () => {
                const chosen = active;
                close();
                if (onExplore) onExplore(chosen);
              },
            }, spec.cta)));
  };

  draw();
  close = modal(box);
}
