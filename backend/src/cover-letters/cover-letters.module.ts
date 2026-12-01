import { Module } from '@nestjs/common';
import { CoverLetterPdfService } from './cover-letter-pdf.service';
import { CoverLettersController } from './cover-letters.controller';
import { CoverLettersService } from './cover-letters.service';

@Module({
  controllers: [CoverLettersController],
  providers: [CoverLettersService, CoverLetterPdfService],
  exports: [CoverLettersService],
})
export class CoverLettersModule {}
