import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  PageHeadline,
  Separator,
} from '@maw/ui-lib';
import { getTranslations } from 'next-intl/server';
import { getAppConfigService } from '@/config/get-app-config-service';
import { ShareButton } from '@/platform/share/components';
import { ContactForm } from './ContactForm';

export async function ContactPage() {
  const t = await getTranslations();
  const { contactEmail, githubUrl } = getAppConfigService().getDeploymentMeta();

  return (
    <>
      <PageHeadline
        className="mx-auto w-full max-w-screen-lg"
        actions={<ShareButton section="support:contact" />}
      >
        {t('common.navigation.contact')}
      </PageHeadline>

      <div
        className="mx-auto mt-10 grid w-full max-w-screen-lg grid-cols-1 gap-10 lg:grid-cols-2 lg:gap-16"
        data-track-section="support:contact"
      >
        <div className="flex flex-col gap-6">
          <p className="text-xl leading-relaxed">
            {t('common.app.contactForm.intro')}
          </p>
          <p className="text-muted-foreground text-base">
            {t.rich('common.app.contactForm.reportIssues', {
              linkTag: (chunks) => (
                <a
                  href={`${githubUrl}/issues`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-primary hover:underline"
                  data-track="contact:report-issues"
                >
                  {chunks}
                </a>
              ),
            })}
          </p>
          <div className="hidden lg:block">
            <Separator className="my-4" />
            <p className="text-muted-foreground text-sm italic">
              {t.rich('common.app.contactForm.alternative', {
                email: contactEmail,
                linkTag: (chunks) => (
                  <a
                    href={`mailto:${contactEmail}`}
                    className="text-primary hover:underline"
                    data-track="contact:email"
                  >
                    {chunks}
                  </a>
                ),
              })}
            </p>
          </div>
        </div>

        <div className="flex flex-col gap-6">
          <Card className="w-full">
            <CardHeader>
              <CardTitle>{t('common.app.contactForm.title')}</CardTitle>
            </CardHeader>
            <CardContent>
              <ContactForm contactEmail={contactEmail} />
            </CardContent>
          </Card>

          <div className="lg:hidden">
            <p className="text-muted-foreground text-center text-sm italic">
              {t.rich('common.app.contactForm.alternative', {
                email: contactEmail,
                linkTag: (chunks) => (
                  <a
                    href={`mailto:${contactEmail}`}
                    className="text-primary hover:underline"
                    data-track="contact:email"
                  >
                    {chunks}
                  </a>
                ),
              })}
            </p>
          </div>
        </div>
      </div>
    </>
  );
}
