// Copyright 2026 KMB Steuerberatung & Partner GmbH
// SPDX-License-Identifier: Apache-2.0

import {
  archiveIndexSchema,
  closedTicketListSchema,
  closedTicketPageSchema,
  helpdeskAssigneeEmail,
  helpdeskRosterSchema,
  ticketAssigneeResultSchema,
  defaultTicketFileBytes,
  defaultTicketFileTypes,
  isoDateToDisplay,
  renderMarkdownHtml,
  publicTicketStateSchema,
  sessionViewSchema,
  ticketFileViewSchema,
  ticketPageSchema,
  ticketSavedSchema,
  ticketWorkSchema,
  type TicketPage,
  catalogLabel,
  localizedText,
} from '@kmbhelp/shared';
import { useEffect, useRef, useState, type DragEvent, type ReactNode } from 'react';
import { Link, useParams } from 'react-router-dom';
import { deleteJson, getJson, postJson, RequestFailed } from './api.js';
import { impactLabel, priorityLabel } from './format.js';
import { Hint } from './hint.js';
import { useLocale } from './locale.js';
import { htmlToMarkdown } from './wiki-text.js';

type StoredFile = { id: string; name: string; bytes: number; createdAt: string };

export function ClosedTicketsPage() {
  const { copy } = useLocale();
  const [rows, setRows] = useState<
    Array<{ code: string; subject: string; assigneeEmail: string; verdict: string }>
  >([]);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let cancelled = false;
    getJson('/api/v1/tickets/closed', (value) => closedTicketListSchema.parse(value))
      .then((body) => {
        if (!cancelled) setRows(body.tickets);
      })
      .catch(() => {
        if (!cancelled) setFailed(true);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  return (
    <>
      <h1>{copy.guides}</h1>
      <p>{copy.closedLead}</p>
      {failed ? <p role="alert">{copy.loadFailed}</p> : null}
      <div className="ticket-scroll">
        <table className="ticket-table">
          <thead>
            <tr>
              <th scope="col">{copy.ticketId}</th>
              <th scope="col">{copy.assignedStaff}</th>
              <th scope="col">{copy.subject}</th>
              <th scope="col">{copy.verdictTitle}</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => (
              <tr key={row.code}>
                <td>
                  <a href={`/abgeschlossen/${row.code}`} target="_blank" rel="noopener noreferrer">
                    {row.code}
                  </a>
                </td>
                <td>{row.assigneeEmail}</td>
                <td>{row.subject}</td>
                <td>
                  <a href={`/abgeschlossen/${row.code}`} target="_blank" rel="noopener noreferrer">
                    {row.verdict}
                  </a>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  );
}

export function ClosedSummaryPage() {
  const { copy } = useLocale();
  const { code = '' } = useParams();
  const [page, setPage] = useState<{ subject: string; summary: string; verdict: string } | null>(
    null,
  );
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let cancelled = false;
    getJson(`/api/v1/tickets/closed/${code}`, (value) => closedTicketPageSchema.parse(value))
      .then((body) => {
        if (!cancelled) setPage(body);
      })
      .catch(() => {
        if (!cancelled) setFailed(true);
      });
    return () => {
      cancelled = true;
    };
  }, [code]);

  return (
    <>
      <h1>{code}</h1>
      {failed ? <p role="alert">{copy.loadFailed}</p> : null}
      {page ? (
        <>
          <p>{page.subject}</p>
          <h2>{copy.verdictTitle}</h2>
          <p>{page.verdict}</p>
          <h2>{copy.summaryTitle}</h2>
          <p>{page.summary}</p>
          <p>
            <Link to={`/archiv/${code}`}>{copy.archiveIndex}</Link>
          </p>
        </>
      ) : null}
    </>
  );
}

export function ArchiveIndexPage() {
  const { copy } = useLocale();
  const { code = '' } = useParams();
  const [markdown, setMarkdown] = useState('');
  const [archived, setArchived] = useState(false);
  const [files, setFiles] = useState<Array<{ name: string; bytes: number; modifiedAt: string }>>(
    [],
  );
  const [allowed, setAllowed] = useState(false);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let cancelled = false;
    getJson('/api/v1/auth/session', (value) => sessionViewSchema.parse(value))
      .then(async (session) => {
        if (!(session.signedIn || session.internalAdmin) || cancelled) return;
        setAllowed(true);
        const body = await getJson(`/api/v1/staff/tickets/archive/${code}`, (value) =>
          archiveIndexSchema.parse(value),
        );
        if (cancelled) return;
        setMarkdown(body.markdown);
        setArchived(body.archived);
        setFiles(body.files);
      })
      .catch(() => {
        if (!cancelled) setFailed(true);
      });
    return () => {
      cancelled = true;
    };
  }, [code]);

  return (
    <>
      <h1>
        {copy.ticketHeading} {code}
      </h1>
      {failed ? <p role="alert">{copy.loadFailed}</p> : null}
      {allowed ? (
        <>
          {archived ? (
            <p className="archive-links">
              <a href={`/api/v1/staff/tickets/archive/${code}/summary.md`}>{copy.summaryTitle}</a>
              <a href={`/api/v1/staff/tickets/archive/${code}/fazit.md`}>{copy.verdictTitle}</a>
              <a href={`/api/v1/staff/tickets/archive/${code}/ticket.pdf`}>ticket.pdf</a>
            </p>
          ) : null}
          <article
            className="md"
            dangerouslySetInnerHTML={{ __html: renderMarkdownHtml(markdown) }}
          />
          <h2>{copy.fileName}</h2>
          <FileTable
            rows={files.map((file) => ({
              key: file.name,
              name: file.name,
              bytes: file.bytes,
              at: file.modifiedAt,
              href: `/api/v1/staff/tickets/archive/${code}/dateien/${encodeURIComponent(file.name)}`,
            }))}
          />
        </>
      ) : null}
    </>
  );
}

export function TicketWikiPage() {
  const { lang, copy } = useLocale();
  const { code = '' } = useParams();
  const [header, setHeader] = useState<TicketPage | null>(null);
  const [assigneeEmail, setAssigneeEmail] = useState(helpdeskAssigneeEmail);
  const [roster, setRoster] = useState<Array<{ displayName: string; email: string }>>([]);
  const [reloadToken, setReloadToken] = useState(0);
  const [staff, setStaff] = useState(false);
  const [mayClose, setMayClose] = useState(true);
  const [mayAssign, setMayAssign] = useState(false);
  const [, setMarkdown] = useState('');
  const [first, setFirst] = useState('');
  const [requester, setRequester] = useState('');
  const [files, setFiles] = useState<StoredFile[]>([]);
  const [updatedAt, setUpdatedAt] = useState<string | null>(null);
  const [lastEditor, setLastEditor] = useState<string | null>(null);
  const [history, setHistory] = useState('');
  const [notice, setNotice] = useState('');
  const [failed, setFailed] = useState(false);
  const [fileError, setFileError] = useState('');
  const [fileTypes, setFileTypes] = useState(() => defaultTicketFileTypes.split(', '));
  const [maxFileBytes, setMaxFileBytes] = useState(defaultTicketFileBytes);
  const [confirming, setConfirming] = useState<
    'text' | 'file' | 'delete' | 'ask' | 'close' | 'assignee' | 'priority' | null
  >(null);
  const [loaded, setLoaded] = useState(false);
  const draft = useRef('');
  const pendingFile = useRef<File | null>(null);
  const pendingDelete = useRef<string>('');
  const pendingAssignee = useRef('');
  const pendingPriority = useRef('');
  const surface = useRef<HTMLDivElement>(null);
  const picker = useRef<HTMLInputElement>(null);
  const dropRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    let cancelled = false;
    setLoaded(false);
    getJson(`/api/v1/tickets/page/${code}`, (value) => ticketPageSchema.parse(value))
      .then((body) => {
        if (!cancelled) {
          setHeader(body);
          setAssigneeEmail(body.assigneeEmail);
        }
      })
      .catch(() => {
        if (!cancelled) setFailed(true);
      });
    getJson('/api/v1/tickets/assignees', (value) => helpdeskRosterSchema.parse(value))
      .then((body) => {
        if (!cancelled) setRoster(body.staff);
      })
      .catch(() => undefined);
    getJson('/api/v1/auth/session', (value) => sessionViewSchema.parse(value))
      .then(async (session) => {
        const allowed = session.signedIn || session.internalAdmin;
        if (!cancelled) {
          setMayClose(session.audience !== 'user');
          setMayAssign(session.audience === 'administrator' || session.internalAdmin);
        }
        if (!allowed || cancelled) return;
        setStaff(true);
        const work = await getJson(`/api/v1/staff/tickets/work/${code}`, (value) =>
          ticketWorkSchema.parse(value),
        );
        if (cancelled) return;
        setFirst(work.body);
        setRequester(work.requesterName ?? '');
        draft.current = work.workingMarkdown;
        setMarkdown(work.workingMarkdown);
        setUpdatedAt(work.updatedAt);
        setLastEditor(work.lastEditor);
        setHistory(work.history);
        setFiles(work.files);
        setFileTypes(work.fileTypes);
        setMaxFileBytes(work.maxFileBytes);
        setLoaded(true);
      })
      .catch(() => {
        if (!cancelled) setStaff(false);
      });
    return () => {
      cancelled = true;
    };
  }, [code, reloadToken]);

  useEffect(() => {
    if (!loaded || !surface.current) return;
    surface.current.innerHTML = renderMarkdownHtml(draft.current);
  }, [loaded, code, reloadToken]);

  function confirmMessage(): string {
    if (confirming === 'delete') return copy.confirmDelete;
    if (confirming === 'ask') return copy.confirmAsk;
    if (confirming === 'assignee') return copy.confirmAssignee;
    if (confirming === 'priority') return copy.confirmPriority;
    if (confirming === 'close') return copy.confirmFinish;
    if (confirming === 'text') return `${copy.saveText}?`;
    return `${copy.addFile}?`;
  }

  function acceptConfirm() {
    const kind = confirming;
    setConfirming(null);
    if (kind === 'text') void saveText();
    if (kind === 'file') void storeFile();
    if (kind === 'delete') void removeFile();
    if (kind === 'ask') void askAssignee();
    if (kind === 'assignee' && pendingAssignee.current) {
      void changeAssignee(pendingAssignee.current);
    }
    if (kind === 'priority' && pendingPriority.current) {
      void changePriority(pendingPriority.current);
    }
    if (kind === 'close') void finishTicket();
  }

  async function saveText(): Promise<boolean> {
    try {
      const next = htmlToMarkdown(surface.current?.innerHTML ?? '');
      const result = await postJson(
        `/api/v1/staff/tickets/work/${code}`,
        { markdown: next },
        (value) => ticketSavedSchema.parse(value),
      );
      setMarkdown(next);
      setUpdatedAt(result.updatedAt);
      setLastEditor(result.lastEditor);
      setHistory(result.history);
      setNotice(copy.saved);
      setFileError('');
      return true;
    } catch (error) {
      setNotice('');
      const text = error instanceof RequestFailed ? error.text : null;
      setFileError(text ? localizedText(lang, text) : copy.saveFailed);
      return false;
    }
  }

  async function toggleOpen() {
    if (!header || header.frozen) return;
    try {
      const next = await postJson(
        `/api/v1/tickets/public/${header.number}`,
        { action: 'toggle' },
        (value) => publicTicketStateSchema.parse(value),
      );
      setHeader({ ...header, status: next.status });
      setFileError('');
    } catch (error) {
      const text = error instanceof RequestFailed ? error.text : null;
      setFileError(text ? localizedText(lang, text) : copy.saveFailed);
    }
  }

  async function finishTicket() {
    if (!header) return;
    const saved = await saveText();
    if (!saved) return;
    try {
      await postJson(`/api/v1/tickets/public/${header.number}`, { action: 'close' }, (value) =>
        publicTicketStateSchema.parse(value),
      );
      setNotice(copy.closeQueued);
      setReloadToken((value) => value + 1);
    } catch (error) {
      setNotice('');
      const text = error instanceof RequestFailed ? error.text : null;
      setFileError(text ? localizedText(lang, text) : copy.sendFailed);
    }
  }

  async function changeAssignee(email: string) {
    const previous = assigneeEmail;
    setAssigneeEmail(email);
    try {
      const result = await postJson(
        `/api/v1/staff/tickets/work/${code}/assignee`,
        { assigneeEmail: email },
        (value) => ticketAssigneeResultSchema.parse(value),
      );
      setAssigneeEmail(result.assigneeEmail);
      setHeader((current) =>
        current ? { ...current, assigneeEmail: result.assigneeEmail } : current,
      );
      setNotice(result.mailed ? copy.assigneeSaved : copy.assigneeMailFailed);
      setFileError('');
    } catch (error) {
      setAssigneeEmail(previous);
      setNotice('');
      const text = error instanceof RequestFailed ? error.text : null;
      setFileError(text ? localizedText(lang, text) : copy.saveFailed);
    }
  }

  async function changePriority(priority: string) {
    if (!header) return;
    try {
      const result = await postJson(
        `/api/v1/tickets/public/${header.number}`,
        { action: 'priority', priority },
        (value) => publicTicketStateSchema.parse(value),
      );
      setHeader((current) => (current ? { ...current, priority: result.priority } : current));
      setNotice(copy.prioritySaved);
      setFileError('');
    } catch (error) {
      setNotice('');
      const text = error instanceof RequestFailed ? error.text : null;
      setFileError(text ? localizedText(lang, text) : copy.saveFailed);
    }
  }

  async function askAssignee() {
    if (!header) return;
    try {
      await postJson(`/api/v1/tickets/public/${header.number}/ask`, {}, (value) => value);
      setNotice(copy.mailSent);
      setFileError('');
    } catch (error) {
      setNotice('');
      const text = error instanceof RequestFailed ? error.text : null;
      setFileError(text ? localizedText(lang, text) : copy.sendFailed);
    }
  }

  function chooseFile(file: File | undefined) {
    if (!file) return;
    const extension = file.name.split('.').pop()?.toLowerCase() ?? '';
    const named = file.name.includes('.') && extension !== '';
    if (!named || !fileTypes.includes(extension)) {
      setFileError(copy.fileTypeRejected);
      return;
    }
    if (file.size < 1 || file.size > maxFileBytes) {
      setFileError(copy.fileTooBig);
      return;
    }
    setFileError('');
    pendingFile.current = file;
    setConfirming('file');
  }

  async function storeFile() {
    const file = pendingFile.current;
    if (!file) return;
    try {
      const contentBase64 = await readBase64(file);
      const stored = await postJson(
        `/api/v1/staff/tickets/work/${code}/files`,
        { name: file.name, mediaType: file.type || 'application/octet-stream', contentBase64 },
        (value) => ticketFileViewSchema.parse(value),
      );
      setFiles((current) => [...current, stored]);
      setFileError('');
      pendingFile.current = null;
    } catch (error) {
      const text = error instanceof RequestFailed ? error.text : null;
      setFileError(text ? localizedText(lang, text) : copy.fileContentRejected);
    }
  }

  async function removeFile() {
    const id = pendingDelete.current;
    if (!id) return;
    await deleteJson(`/api/v1/staff/tickets/work/${code}/files/${id}`, (value) => value);
    setFiles((current) => current.filter((file) => file.id !== id));
  }

  function keepSelection(event: { preventDefault: () => void }) {
    event.preventDefault();
  }

  function format(command: string, value?: string) {
    surface.current?.focus();
    document.execCommand(command, false, value);
  }

  function addLink() {
    const href = window.prompt(copy.linkAsk);
    if (!href) return;
    format('createLink', href);
  }

  function addCode() {
    const selected = document.getSelection()?.toString() || 'Code';
    const safe = selected.replace(/[&<>]/gu, (char) =>
      char === '&' ? '&amp;' : char === '<' ? '&lt;' : '&gt;',
    );
    format('insertHTML', `<code>${safe}</code>`);
  }

  function onDrop(event: DragEvent<HTMLButtonElement>) {
    event.preventDefault();
    chooseFile(event.dataTransfer.files[0]);
  }

  const frozen = header?.frozen ?? false;
  const category = header ? catalogLabel(lang, header.categoryLabelDe, header.categoryLabelEn) : '';

  return (
    <>
      <h1>{code}</h1>
      {failed ? <p role="alert">{copy.loadFailed}</p> : null}
      {header ? (
        <dl className="ticket-facts">
          <div>
            <dt>{copy.ticketId}</dt>
            <dd>{header.code}</dd>
          </div>
          <div>
            <dt>{copy.category}</dt>
            <dd>{category}</dd>
          </div>
          <div>
            <dt>{copy.impact}</dt>
            <dd>{impactLabel(header.impact, copy)}</dd>
          </div>
          <div>
            <dt>{copy.subject}</dt>
            <dd>{header.subject}</dd>
          </div>
          <div>
            <dt>{copy.assignedStaff}</dt>
            <dd>
              {staff && !frozen ? (
                <span className="assignee-line">
                  <Hint text={copy.askStaffTitle}>
                    <button
                      type="button"
                      aria-label={copy.askStaffTitle}
                      disabled={header.status !== 'open'}
                      onClick={() => setConfirming('ask')}
                    >
                      {copy.askStaff}
                    </button>
                  </Hint>
                  {mayAssign ? (
                    <select
                      aria-label={copy.assignedStaff}
                      value={assigneeEmail}
                      onChange={(event) => {
                        const next = event.target.value;
                        if (next === assigneeEmail) return;
                        pendingAssignee.current = next;
                        setConfirming('assignee');
                      }}
                    >
                      {assigneeChoices(roster, assigneeEmail).map((person) => (
                        <option key={person.email} value={person.email}>
                          {person.displayName} ({person.email})
                        </option>
                      ))}
                    </select>
                  ) : (
                    header.assigneeEmail
                  )}
                </span>
              ) : (
                header.assigneeEmail
              )}
              {confirming === 'ask' || confirming === 'assignee' ? (
                <InlineConfirm
                  message={confirmMessage()}
                  yesLabel={copy.confirmYes}
                  noLabel={copy.confirmNo}
                  onYes={acceptConfirm}
                  onNo={() => setConfirming(null)}
                />
              ) : null}
            </dd>
          </div>
          <div>
            <dt>{copy.dueOn}</dt>
            <dd>{header.dueOn ? isoDateToDisplay(header.dueOn) : copy.noDue}</dd>
          </div>
          {staff ? (
            <div>
              <dt>{copy.submittedBy}</dt>
              <dd>{requester || copy.noDue}</dd>
            </div>
          ) : null}
          <div>
            <dt>{copy.priority}</dt>
            <dd>
              {staff && !frozen ? (
                <select
                  aria-label={copy.priority}
                  value={header.priority}
                  onChange={(event) => {
                    const next = event.target.value;
                    if (next === header.priority) return;
                    pendingPriority.current = next;
                    setConfirming('priority');
                  }}
                >
                  <option value="p1">{copy.priorityP1}</option>
                  <option value="p2">{copy.priorityP2}</option>
                  <option value="p3">{copy.priorityP3}</option>
                </select>
              ) : (
                priorityLabel(header.priority, copy)
              )}
              {confirming === 'priority' ? (
                <InlineConfirm
                  message={confirmMessage()}
                  yesLabel={copy.confirmYes}
                  noLabel={copy.confirmNo}
                  onYes={acceptConfirm}
                  onNo={() => setConfirming(null)}
                />
              ) : null}
            </dd>
          </div>
          {staff ? (
            <div>
              <dt>{copy.changedAt}</dt>
              <dd>{updatedAt ? formatWhen(updatedAt) : copy.notYet}</dd>
            </div>
          ) : null}
          {staff ? (
            <div>
              <dt>{copy.lastEditor}</dt>
              <dd>{lastEditor || copy.notYet}</dd>
            </div>
          ) : null}
          {staff ? (
            <div className="ticket-original-block">
              <dt>{copy.firstDescription}</dt>
              <dd>
                <textarea
                  className="ticket-original"
                  rows={6}
                  readOnly
                  value={first}
                  aria-label={copy.firstDescription}
                />
              </dd>
            </div>
          ) : null}
        </dl>
      ) : null}
      {staff ? (
        <>
          {frozen ? <p>{copy.frozenNote}</p> : null}
          <div className="wiki-head">
            <strong>{copy.ticketHeading}</strong>
            <span className="wiki-actions">
              {header ? (
                <Hint text={header.status === 'open' ? copy.setInactiveTitle : copy.setActiveTitle}>
                  <input
                    className="wiki-open"
                    type="checkbox"
                    checked={header.status === 'open'}
                    disabled={frozen || header.status === 'expired' || header.status === 'closed'}
                    aria-label={
                      header.status === 'open' ? copy.setInactiveTitle : copy.setActiveTitle
                    }
                    onChange={() => void toggleOpen()}
                  />
                </Hint>
              ) : null}
              <Hint text={copy.createPdfTitle}>
                <a className="text-button" href={`/api/v1/staff/tickets/work/${code}/pdf`}>
                  {copy.createPdf}
                </a>
              </Hint>
              <Hint text={copy.createCsvTitle}>
                <a className="text-button" href={`/api/v1/staff/tickets/work/${code}/csv`}>
                  {copy.createCsv}
                </a>
              </Hint>
              {mayClose ? (
                <Hint text={copy.confirmFinish}>
                  <button type="button" disabled={frozen} onClick={() => setConfirming('close')}>
                    {copy.closeTicket}
                  </button>
                </Hint>
              ) : null}
              <Hint text={copy.saveTextTitle}>
                <button type="button" disabled={frozen} onClick={() => setConfirming('text')}>
                  {copy.saveText}
                </button>
              </Hint>
              <Hint text={copy.discardTitle}>
                <button
                  type="button"
                  onClick={() => {
                    setNotice(copy.discarded);
                    setFileError('');
                    setReloadToken((value) => value + 1);
                  }}
                >
                  {copy.discard}
                </button>
              </Hint>
            </span>
          </div>
          {confirming === 'text' || confirming === 'close' ? (
            <InlineConfirm
              message={confirmMessage()}
              yesLabel={copy.confirmYes}
              noLabel={copy.confirmNo}
              onYes={acceptConfirm}
              onNo={() => setConfirming(null)}
            />
          ) : null}
          {notice ? <p>{notice}</p> : null}
          <div className="format-bar">
            <Hint text={copy.formatHeadingTitle}>
              <button
                type="button"
                className="format-icon"
                aria-label={copy.formatHeadingTitle}
                disabled={frozen}
                onMouseDown={keepSelection}
                onClick={() => format('formatBlock', 'h2')}
              >
                <FormatMark name="heading" />
              </button>
            </Hint>
            <Hint text={copy.formatBoldTitle}>
              <button
                type="button"
                className="format-icon"
                aria-label={copy.formatBoldTitle}
                disabled={frozen}
                onMouseDown={keepSelection}
                onClick={() => format('bold')}
              >
                <FormatMark name="bold" />
              </button>
            </Hint>
            <Hint text={copy.formatItalicTitle}>
              <button
                type="button"
                className="format-icon"
                aria-label={copy.formatItalicTitle}
                disabled={frozen}
                onMouseDown={keepSelection}
                onClick={() => format('italic')}
              >
                <FormatMark name="italic" />
              </button>
            </Hint>
            <Hint text={copy.formatListTitle}>
              <button
                type="button"
                className="format-icon"
                aria-label={copy.formatListTitle}
                disabled={frozen}
                onMouseDown={keepSelection}
                onClick={() => format('insertUnorderedList')}
              >
                <FormatMark name="list" />
              </button>
            </Hint>
            <Hint text={copy.formatLinkTitle}>
              <button
                type="button"
                className="format-icon"
                aria-label={copy.formatLinkTitle}
                disabled={frozen}
                onMouseDown={keepSelection}
                onClick={addLink}
              >
                <FormatMark name="link" />
              </button>
            </Hint>
            <Hint text={copy.formatCodeTitle}>
              <button
                type="button"
                className="format-icon"
                aria-label={copy.formatCodeTitle}
                disabled={frozen}
                onMouseDown={keepSelection}
                onClick={addCode}
              >
                <FormatMark name="code" />
              </button>
            </Hint>
          </div>
          <p className="ticket-work-label">{copy.workDescription}</p>
          <div
            ref={surface}
            className="wiki wysiwyg"
            contentEditable={frozen ? 'false' : 'true'}
            role="textbox"
            aria-multiline="true"
            aria-label={copy.workDescription}
            suppressContentEditableWarning
          />
          <p>{copy.fileHint}</p>
          <button
            ref={dropRef}
            type="button"
            className="drop"
            disabled={frozen}
            onClick={() => picker.current?.click()}
            onDragOver={(event) => event.preventDefault()}
            onDrop={onDrop}
          >
            {copy.dropHint}
          </button>
          <input
            ref={picker}
            className="file-input"
            type="file"
            accept={fileTypes.map((extension) => `.${extension}`).join(',')}
            disabled={frozen}
            onChange={(event) => {
              chooseFile(event.target.files?.[0]);
              event.target.value = '';
            }}
          />
          {confirming === 'file' ? (
            <InlineConfirm
              message={confirmMessage()}
              yesLabel={copy.confirmYes}
              noLabel={copy.confirmNo}
              onYes={acceptConfirm}
              onNo={() => setConfirming(null)}
            />
          ) : null}
          {fileError ? <p role="alert">{fileError}</p> : null}
          <FileTable
            rows={files.map((file) => ({
              key: file.id,
              name: file.name,
              bytes: file.bytes,
              at: file.createdAt,
              href: `/api/v1/staff/tickets/work/${code}/files/${file.id}`,
              action: frozen ? null : (
                <Hint text={copy.deleteFile}>
                  <button
                    type="button"
                    aria-label={copy.deleteFile}
                    onClick={() => {
                      pendingDelete.current = file.id;
                      setConfirming('delete');
                    }}
                  >
                    D
                  </button>
                </Hint>
              ),
            }))}
          />
          {confirming === 'delete' ? (
            <InlineConfirm
              message={confirmMessage()}
              yesLabel={copy.confirmYes}
              noLabel={copy.confirmNo}
              onYes={acceptConfirm}
              onNo={() => setConfirming(null)}
            />
          ) : null}
          {history ? <pre className="ticket-history">{history}</pre> : null}
        </>
      ) : null}
    </>
  );
}

function InlineConfirm({
  message,
  yesLabel,
  noLabel,
  onYes,
  onNo,
}: {
  message: string;
  yesLabel: string;
  noLabel: string;
  onYes: () => void;
  onNo: () => void;
}) {
  return (
    <div className="confirm confirm-inline" role="dialog">
      <p>{message}</p>
      <div className="form-actions">
        <button type="button" onClick={onYes}>
          {yesLabel}
        </button>
        <button type="button" onClick={onNo}>
          {noLabel}
        </button>
      </div>
    </div>
  );
}

function FormatMark({ name }: { name: 'heading' | 'bold' | 'italic' | 'list' | 'link' | 'code' }) {
  const pen = {
    viewBox: '0 0 24 24',
    width: 18,
    height: 18,
    fill: 'none',
    stroke: 'currentColor',
    strokeWidth: 2,
    strokeLinecap: 'round' as const,
    strokeLinejoin: 'round' as const,
    'aria-hidden': true as const,
    focusable: false as const,
  };
  if (name === 'heading') {
    return (
      <svg {...pen}>
        <path d="M5 6v12M19 6v12M5 12h14" />
      </svg>
    );
  }
  if (name === 'bold') {
    return (
      <svg {...pen}>
        <path d="M7 5h6a4 4 0 0 1 0 8H7zM7 13h7a4 4 0 0 1 0 8H7z" />
      </svg>
    );
  }
  if (name === 'italic') {
    return (
      <svg {...pen}>
        <path d="M15 5H9M19 19H9M14 5l-4 14" />
      </svg>
    );
  }
  if (name === 'list') {
    return (
      <svg {...pen}>
        <path d="M9 7h11M9 12h11M9 17h11" />
        <circle cx="5" cy="7" r="1" fill="currentColor" stroke="none" />
        <circle cx="5" cy="12" r="1" fill="currentColor" stroke="none" />
        <circle cx="5" cy="17" r="1" fill="currentColor" stroke="none" />
      </svg>
    );
  }
  if (name === 'link') {
    return (
      <svg {...pen}>
        <path d="M10 13a5 5 0 0 0 7.5.5l1.5-1.5a5 5 0 0 0-7-7L10.5 6.5" />
        <path d="M14 11a5 5 0 0 0-7.5-.5L5 12a5 5 0 0 0 7 7l1.5-1.5" />
      </svg>
    );
  }
  return (
    <svg {...pen}>
      <path d="M9 8l-4 4 4 4M15 8l4 4-4 4" />
    </svg>
  );
}

function FileTable({
  rows,
}: {
  rows: Array<{
    key: string;
    name: string;
    bytes: number;
    at: string;
    href: string;
    action?: ReactNode;
  }>;
}) {
  const { copy } = useLocale();
  const removable = rows.some((row) => row.action != null);
  return (
    <div className="ticket-scroll">
      <table className="ticket-table">
        <thead>
          <tr>
            <th scope="col">{copy.fileName}</th>
            <th scope="col">{copy.fileBytes}</th>
            <th scope="col">{copy.fileDate}</th>
            <th scope="col">{copy.fileDownload}</th>
            {removable ? <th scope="col">{copy.deleteFile}</th> : null}
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr key={row.key}>
              <td>{row.name}</td>
              <td>{formatBytes(row.bytes)}</td>
              <td>{formatWhen(row.at)}</td>
              <td>
                <a href={row.href} download>
                  {copy.fileDownload}
                </a>
              </td>
              {removable ? <td>{row.action ?? null}</td> : null}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function assigneeChoices(
  roster: Array<{ displayName: string; email: string }>,
  current: string,
): Array<{ displayName: string; email: string }> {
  const rows = [...roster];
  const known = () => new Set(rows.map((person) => person.email.toLowerCase()));
  if (!known().has(helpdeskAssigneeEmail)) {
    rows.unshift({ displayName: helpdeskAssigneeEmail, email: helpdeskAssigneeEmail });
  }
  if (current && !known().has(current.toLowerCase())) {
    rows.push({ displayName: current, email: current });
  }
  return rows;
}

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toLocaleString('de-AT')} KB`;
  return `${(bytes / (1024 * 1024)).toLocaleString('de-AT', { maximumFractionDigits: 1 })} MB`;
}

function formatWhen(value: string): string {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return date.toLocaleString('de-AT', { timeZone: 'Europe/Vienna' });
}

function readBase64(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const value = String(reader.result ?? '');
      resolve(value.includes(',') ? value.slice(value.indexOf(',') + 1) : value);
    };
    reader.onerror = () => reject(new Error('file'));
    reader.readAsDataURL(file);
  });
}
