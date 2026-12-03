import { Module } from '@nestjs/common';
import { CvAnalyzerService } from './cv-analyzer.service';
import { CvParserService } from './cv-parser.service';
import { CvDocxService } from './cv-docx.service';
import { CvPdfService } from './cv-pdf.service';
import { CvsController } from './cvs.controller';
import { CvsService } from './cvs.service';

@Module({
  controllers: [CvsController],
  providers: [CvsService, CvAnalyzerService, CvParserService, CvPdfService, CvDocxService],
  exports: [CvsService, CvAnalyzerService, CvPdfService],
})
export class CvsModule {}
