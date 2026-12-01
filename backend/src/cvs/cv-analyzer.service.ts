import { Injectable } from '@nestjs/common';
import { CvContentData } from './cv.types';

export interface CvAnalysisReport {
  qualityScore: number;
  atsScore: number;
  strengths: string[];
  issues: string[];
  recommendations: string[];
  missingKeywords: string[];
}

@Injectable()
export class CvAnalyzerService {
  analyze(data: CvContentData, jobDescription?: string): CvAnalysisReport {
    let quality = 0;
    let ats = 0;
    const strengths: string[] = [];
    const issues: string[] = [];
    const recommendations: string[] = [];

    const info = data?.personalInfo;
    if (info?.fullName && info?.email && info?.phone) {
      quality += 15;
      ats += 15;
      strengths.push('Coordonnées complètes (nom, e-mail, téléphone)');
    } else {
      issues.push('Coordonnées incomplètes (nom, e-mail ou téléphone manquant)');
      recommendations.push('Ajoutez un e-mail professionnel, un numéro joignable et votre ville/pays.');
    }

    const summaryLen = (data?.summary || '').trim().length;
    if (summaryLen >= 100) {
      quality += 15;
      ats += 15;
      strengths.push('Résumé professionnel structuré');
    } else if (summaryLen >= 30) {
      quality += 8;
      ats += 8;
      recommendations.push('Enrichissez votre résumé professionnel (3 à 4 lignes ciblées).');
    } else {
      issues.push('Résumé professionnel absent ou trop court');
      recommendations.push('Rédigez un résumé clair mentionnant votre objectif et vos atouts clés.');
    }

    const exps = Array.isArray(data?.experiences) ? data.experiences : [];
    if (exps.length > 0) {
      quality += 25;
      ats += 20;
      const detailed = exps.filter((e) => (e.description || '').trim().length >= 50).length;
      const hasMetrics = exps.some((e) => /\d+%|\d+\+|\d+\s?(ans|years|Jahre|clients|projets)/i.test(e.description || ''));
      if (detailed === exps.length) {
        quality += 10;
        strengths.push('Descriptions d’expériences détaillées');
      } else {
        recommendations.push('Détaillez chaque expérience avec des verbes d’action et réalisations.');
      }
      if (hasMetrics) {
        ats += 15;
        strengths.push('Impact mesurable détecté dans les expériences');
      } else {
        recommendations.push('Ajoutez des résultats chiffrés (%, volumes, délais) pour améliorer le score ATS.');
      }
    } else {
      issues.push('Aucune expérience professionnelle ou stage renseigné');
      recommendations.push('Ajoutez au moins vos stages, projets académiques ou emplois précédents.');
    }

    const edu = Array.isArray(data?.education) ? data.education : [];
    if (edu.length > 0) {
      quality += 15;
      ats += 15;
      strengths.push('Parcours académique présent');
    } else {
      issues.push('Section formation manquante');
    }

    const skills = Array.isArray(data?.skills) ? data.skills.filter(Boolean) : [];
    if (skills.length >= 6) {
      quality += 10;
      ats += 10;
      strengths.push(`${skills.length} compétences techniques/transversales listées`);
    } else if (skills.length >= 3) {
      quality += 6;
      ats += 6;
      recommendations.push('Listez 6 à 12 compétences clés alignées avec l’offre visée.');
    } else {
      issues.push('Trop peu de mots-clés de compétences');
    }

    const languages = Array.isArray(data?.languages) ? data.languages : [];
    if (languages.length > 0) {
      quality += 10;
      ats += 10;
      strengths.push('Compétences linguistiques précisées (essentiel à l’international)');
    } else {
      issues.push('Niveaux de langues absents (ex: Allemand B2, Anglais C1)');
      recommendations.push('Indiquez les langues avec leur niveau CECRL (A1–C2).');
    }

    // Optional keyword matching against job description
    const missingKeywords: string[] = [];
    if (jobDescription && jobDescription.trim().length > 20) {
      const cvText = JSON.stringify(data).toLowerCase();
      const tokens = Array.from(
        new Set(
          jobDescription
            .toLowerCase()
            .replace(/[^a-zà-ü0-9+#.\s-]/gi, ' ')
            .split(/\s+/)
            .filter((w) => w.length >= 4),
        ),
      ).slice(0, 30);

      let matched = 0;
      for (const token of tokens) {
        if (cvText.includes(token)) {
          matched += 1;
        } else if (missingKeywords.length < 10) {
          missingKeywords.push(token);
        }
      }

      if (tokens.length > 0) {
        const matchRatio = matched / tokens.length;
        ats = Math.round(ats * 0.7 + matchRatio * 100 * 0.3);
      }
    }

    return {
      qualityScore: Math.min(100, Math.max(0, quality)),
      atsScore: Math.min(100, Math.max(0, ats)),
      strengths,
      issues,
      recommendations,
      missingKeywords,
    };
  }
}
