import { Module } from '@nestjs/common';
import { lireConfigurationEmails } from './configuration-emails.js';
import { EnvoiDesEmailsSmtp } from './envoi-des-emails-smtp.js';
import { EnvoiDesEmails } from './envoi-des-emails.js';

@Module({
  providers: [
    {
      provide: EnvoiDesEmails,
      // Fabrique : les variables sont lues au démarrage, après le chargement de .env par main.ts.
      useFactory: () => new EnvoiDesEmailsSmtp(lireConfigurationEmails()),
    },
  ],
  exports: [EnvoiDesEmails],
})
export class EmailsModule {}
