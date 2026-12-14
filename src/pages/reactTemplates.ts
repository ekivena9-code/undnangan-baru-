/**
 * Peta slug template demo → komponen markup React.
 *
 * Dimuat malas (lazy): markup tiap template baru diunduh saat halamannya dibuka,
 * supaya bundle awal tetap kecil walau semua halaman clone (template demo dan
 * halaman website) berukuran besar.
 *
 * Komponen-komponen ini di-generate dari HTML sumber di src/content/pages lewat
 * `node scripts/generate-home-jsx.mjs <file.html> <Komponen>Markup`. Jangan
 * diedit manual; ubah HTML-nya lalu generate ulang.
 */
import { lazy, type ComponentType, type LazyExoticComponent } from 'react';
import type { MarkupProps } from './ReactPage';

export const reactTemplateMarkups: Record<string, LazyExoticComponent<ComponentType<MarkupProps>>> = {
  'demo-heritage-series-ameera': lazy(() => import('./AmeeraMarkup').then((mod) => ({ default: mod.AmeeraMarkup }))),
  'demo-heritage-series-aruna': lazy(() => import('./ArunaMarkup').then((mod) => ({ default: mod.ArunaMarkup }))),
  'demo-heritage-series-aruna-v2': lazy(() => import('./ArunaV2Markup').then((mod) => ({ default: mod.ArunaV2Markup }))),
  'demo-heritage-series-sandhayu': lazy(() => import('./SandhayuMarkup').then((mod) => ({ default: mod.SandhayuMarkup }))),
  'demo-heritage-series-sandhayu-v2': lazy(() => import('./SandhayuV2Markup').then((mod) => ({ default: mod.SandhayuV2Markup }))),
  'demo-heritage-series-utary': lazy(() => import('./UtaryMarkup').then((mod) => ({ default: mod.UtaryMarkup }))),
  'demo-moody-papercut': lazy(() => import('./PapercutMarkup').then((mod) => ({ default: mod.PapercutMarkup }))),
  'demo-moody-sweetpink-fix': lazy(() => import('./SweetpinkMarkup').then((mod) => ({ default: mod.SweetpinkMarkup }))),
  'demo-moody-wave': lazy(() => import('./WaveMarkup').then((mod) => ({ default: mod.WaveMarkup }))),
  'demo-premium-01': lazy(() => import('./EndlessLove01Markup').then((mod) => ({ default: mod.EndlessLove01Markup }))),
  'demo-premium-02': lazy(() => import('./Flawless02Markup').then((mod) => ({ default: mod.Flawless02Markup }))),
  'demo-premium-03-sage': lazy(() => import('./Sage03Markup').then((mod) => ({ default: mod.Sage03Markup }))),
  'demo-premium-04': lazy(() => import('./Alyssa04Markup').then((mod) => ({ default: mod.Alyssa04Markup }))),
  'demo-premium-05': lazy(() => import('./Shakira05Markup').then((mod) => ({ default: mod.Shakira05Markup }))),
  'demo-premium-06-danila-redesign': lazy(() => import('./DanilaRedesign06Markup').then((mod) => ({ default: mod.DanilaRedesign06Markup }))),
  'demo-premium-07-ariya': lazy(() => import('./Ariya07Markup').then((mod) => ({ default: mod.Ariya07Markup }))),
  'demo-premium-08-beanca': lazy(() => import('./Beanca08Markup').then((mod) => ({ default: mod.Beanca08Markup }))),
  'demo-premium-09-ivanna': lazy(() => import('./Ivanna09Markup').then((mod) => ({ default: mod.Ivanna09Markup }))),
  'demo-premium-10-flara': lazy(() => import('./Flara10Markup').then((mod) => ({ default: mod.Flara10Markup }))),
  'demo-premium-11-kila': lazy(() => import('./Kila11Markup').then((mod) => ({ default: mod.Kila11Markup }))),
  'demo-watercolor-01-dandelion': lazy(() => import('./Dandelion01Markup').then((mod) => ({ default: mod.Dandelion01Markup }))),
  'demo-watercolor-02-alyssum': lazy(() => import('./Alyssum02Markup').then((mod) => ({ default: mod.Alyssum02Markup }))),
  'demo-watercolor-03-lotus': lazy(() => import('./Lotus03Markup').then((mod) => ({ default: mod.Lotus03Markup }))),
  'demo-watercolor-04-bluebell': lazy(() => import('./Bluebell04Markup').then((mod) => ({ default: mod.Bluebell04Markup }))),
  'demo-watercolor-05-rainlily': lazy(() => import('./Rainlily05Markup').then((mod) => ({ default: mod.Rainlily05Markup }))),
  'portfolio-bydreamy': lazy(() => import('./PortfolioBydreamyMarkup').then((mod) => ({ default: mod.PortfolioBydreamyMarkup }))),
  'portfolio': lazy(() => import('./PortfolioMarkup').then((mod) => ({ default: mod.PortfolioMarkup }))),
  'video-statik': lazy(() => import('./VideoStatikMarkup').then((mod) => ({ default: mod.VideoStatikMarkup }))),
  'wedding-frame': lazy(() => import('./WeddingFrameMarkup').then((mod) => ({ default: mod.WeddingFrameMarkup }))),
  'katalog-website': lazy(() => import('./KatalogWebsiteMarkup').then((mod) => ({ default: mod.KatalogWebsiteMarkup }))),
  'katalog-video-statik': lazy(() => import('./KatalogVideoStatikMarkup').then((mod) => ({ default: mod.KatalogVideoStatikMarkup }))),
  'katalog-buku-tamu-fix': lazy(() => import('./KatalogBukuTamuMarkup').then((mod) => ({ default: mod.KatalogBukuTamuMarkup }))),
  '404-not-found': lazy(() => import('./NotFoundMarkup').then((mod) => ({ default: mod.NotFoundMarkup }))),
  'astri-ando': lazy(() => import('./AstriAndoMarkup').then((mod) => ({ default: mod.AstriAndoMarkup }))),
  'felivia-jordie': lazy(() => import('./FeliviaJordieMarkup').then((mod) => ({ default: mod.FeliviaJordieMarkup }))),
  'denisefarhan': lazy(() => import('./DeniseFarhanMarkup').then((mod) => ({ default: mod.DeniseFarhanMarkup }))),
  'nida-maulana': lazy(() => import('./NidaMaulanaMarkup').then((mod) => ({ default: mod.NidaMaulanaMarkup }))),
  'nisrina-tito': lazy(() => import('./NisrinaTitoMarkup').then((mod) => ({ default: mod.NisrinaTitoMarkup }))),
  'via-hizkia': lazy(() => import('./ViaHizkiaMarkup').then((mod) => ({ default: mod.ViaHizkiaMarkup }))),
  'tasha-ali': lazy(() => import('./TashaAliMarkup').then((mod) => ({ default: mod.TashaAliMarkup }))),
};
