'use client';

import {
  Card,
  CardContent,
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
  Icon,
  Table,
  TableBody,
  TableCell,
  TableRow,
} from '@maw/ui-lib';
import { formatSecondsToHHMMSS } from '@maw/utils/formatter';
import { useTranslations } from 'next-intl';
import { type PropsWithChildren, useMemo } from 'react';
import { RelativeTime } from '@/components/RelativeTime';
import { useRuntimeStore } from '@/stores';

export function SessionDiagnostics() {
  const runtime = useRuntimeStore();
  const t = useTranslations();

  const startedAt = useMemo(
    () => (runtime.startedAt ? new Date(runtime.startedAt) : undefined),
    [runtime.startedAt],
  );

  return (
    <Card
      className="gap-0"
      data-testid="session-diagnostics"
      data-track-section="settings:session-diagnostics"
    >
      <Collapsible>
        <CollapsibleTrigger
          className="focus-visible:ring-ring/50 flex w-full items-start justify-between gap-4 rounded-lg px-6 text-left outline-none focus-visible:ring-[3px] [&[data-panel-open]>svg]:rotate-180"
          data-track="settings:session-diagnostics:toggle"
        >
          <span className="flex flex-col gap-1">
            <span className="leading-none font-semibold">
              {t('settings.sessionDiagnostics.title')}
            </span>
            <span className="text-muted-foreground text-sm">
              {t('settings.sessionDiagnostics.description')}
            </span>
          </span>
          <Icon
            icon="chevronDown"
            aria-hidden="true"
            className="text-muted-foreground mt-0.5 size-4 shrink-0 transition-transform"
          />
        </CollapsibleTrigger>
        <CollapsibleContent>
          <CardContent className="flex flex-col gap-2 pt-4">
            <small className="text-muted-foreground">
              <i>{t('settings.sessionDiagnostics.disclaimer')}</i>
            </small>
            <Table>
              <TableBody>
                <TableRow>
                  <TableCellLabel>
                    {t('settings.sessionDiagnostics.startedAgo')}
                  </TableCellLabel>
                  <TableCellValue>
                    {startedAt ? (
                      <RelativeTime date={startedAt} />
                    ) : (
                      t('common.state.notAvailable')
                    )}
                  </TableCellValue>
                </TableRow>
                <TableRow>
                  <TableCellLabel>
                    {t('settings.sessionDiagnostics.visibilitySeconds')}
                  </TableCellLabel>
                  <TableCellValue>
                    {formatSecondsToHHMMSS(runtime.document.visibilitySeconds)}
                  </TableCellValue>
                </TableRow>
                <TableRow>
                  <TableCellLabel>
                    {t('settings.sessionDiagnostics.isDocumentVisible')}
                  </TableCellLabel>
                  <TableCellValue>
                    {runtime.document.isVisible
                      ? t('common.action.yes')
                      : t('common.action.no')}
                  </TableCellValue>
                </TableRow>
                <TableRow>
                  <TableCellLabel>
                    {t('settings.sessionDiagnostics.userActivation')}
                  </TableCellLabel>
                  <TableCellValue>
                    {runtime.userActivation.unlocked
                      ? t('common.state.completed')
                      : t('common.state.pending')}
                  </TableCellValue>
                </TableRow>
                <TableRow>
                  <TableCellLabel>
                    {t('settings.sessionDiagnostics.lastActivation')}
                  </TableCellLabel>
                  <TableCellValue>
                    {runtime.userActivation.lastEventAt > 0 ? (
                      <RelativeTime date={runtime.userActivation.lastEventAt} />
                    ) : (
                      t('common.state.notAvailable')
                    )}
                  </TableCellValue>
                </TableRow>
                <TableRow>
                  <TableCellLabel>
                    {t('settings.sessionDiagnostics.navigationCount')}
                  </TableCellLabel>
                  <TableCellValue>{runtime.navigationCount}</TableCellValue>
                </TableRow>
                {runtime.adblockerSuspected !== null && (
                  <TableRow>
                    <TableCellLabel>
                      {runtime.adblockerSuspected
                        ? t('settings.sessionDiagnostics.adblockerSuspected')
                        : t('settings.sessionDiagnostics.adblockerNotDetected')}
                    </TableCellLabel>
                    <TableCellValue>✅</TableCellValue>
                  </TableRow>
                )}
                <TableRow>
                  <TableCellLabel>
                    {t('settings.sessionDiagnostics.flaimSurveyResult')}
                  </TableCellLabel>
                  <TableCellValue>
                    {runtime.flaimSurveyResult
                      ? t('common.state.done')
                      : t('common.state.pending')}
                  </TableCellValue>
                </TableRow>
              </TableBody>
            </Table>
          </CardContent>
        </CollapsibleContent>
      </Collapsible>
    </Card>
  );
}

function TableCellLabel({ children }: PropsWithChildren) {
  return (
    <TableCell className="block w-3/5 py-2 pb-0 font-medium sm:table-cell">
      {children}
    </TableCell>
  );
}

function TableCellValue({ children }: PropsWithChildren) {
  return <TableCell className="block sm:table-cell">{children}</TableCell>;
}
