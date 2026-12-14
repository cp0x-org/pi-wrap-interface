import { useState } from 'react';
import { useIntl } from 'react-intl';
import { Accordion, AccordionDetails, AccordionSummary, Box, Chip, Typography } from '@mui/material';
import ExpandMoreIcon from '@mui/icons-material/ExpandMore';

// Chain names and token symbols are technical identifiers and stay untranslated;
// only the `descId` copy is localised.
const NETWORKS = [
  { name: 'Ethereum', native: 'ETH', wrapped: 'WETH', descId: 'network.ethereum.desc' },
  { name: 'Base', native: 'ETH', wrapped: 'WETH', descId: 'network.base.desc' },
  { name: 'HyperEVM', native: 'HYPE', wrapped: 'WHYPE', descId: 'network.hyperevm.desc' },
  { name: 'MegaETH', native: 'ETH', wrapped: 'WETH', descId: 'network.megaeth.desc' },
  { name: 'Arbitrum', native: 'ETH', wrapped: 'WETH', descId: 'network.arbitrum.desc' },
  { name: 'Optimism', native: 'ETH', wrapped: 'WETH', descId: 'network.optimism.desc' },
  { name: 'Polygon', native: 'POL', wrapped: 'WPOL', descId: 'network.polygon.desc' },
  { name: 'Unichain', native: 'ETH', wrapped: 'WETH', descId: 'network.unichain.desc' }
];

function NetworkList() {
  const intl = useIntl();
  return (
    <Box component="ul" sx={{ m: 0, p: 0, listStyle: 'none', display: 'flex', flexDirection: 'column', gap: 1.5 }}>
      {NETWORKS.map((n) => (
        <Box
          key={n.name}
          component="li"
          sx={{
            display: 'flex',
            flexDirection: 'column',
            gap: 0.25,
            bgcolor: 'var(--surface3)',
            borderRadius: 'var(--r-control)',
            p: 1.5
          }}
        >
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, flexWrap: 'wrap' }}>
            <Typography component="span" variant="subtitle1">
              {n.name}
            </Typography>
            <Chip label={`${n.native} → ${n.wrapped}`} size="small" />
          </Box>
          <Typography variant="body2" color="text.secondary">
            {intl.formatMessage({ id: n.descId })}
          </Typography>
        </Box>
      ))}
    </Box>
  );
}

type FaqItem = {
  /** Translation id of the question. */
  questionId: string;
  /** Translation id of the answer, or a rendered node for non-text answers. */
  answerId?: string;
  answer?: React.ReactNode;
};

type FaqHeadingProps = {
  /** Id of the heading; MUI Accordion uses it as `aria-labelledby` of the answer region. */
  id: string;
  /** Id of the answer region; MUI Accordion reads it off this element's props to id the region. */
  'aria-controls': string;
  children: React.ReactNode;
};

/**
 * Wraps the accordion trigger in a real heading (WAI-ARIA accordion pattern) — a heading
 * placed *inside* the button is dropped from the AX tree, so it has to sit outside it.
 * MUI's Accordion reads `id` / `aria-controls` off its first child's React props to wire
 * up the answer region; `aria-controls` is not a valid attribute on a heading, so it is
 * consumed here and never reaches the DOM. Styling is fully inherited: visually a no-op.
 */
function FaqHeading({ id, children }: FaqHeadingProps) {
  return (
    <Box component="h3" id={id} sx={{ m: 0, font: 'inherit', color: 'inherit' }}>
      {children}
    </Box>
  );
}

const FAQ_ITEMS: FaqItem[] = [
  { questionId: 'faq.q.whatIsWrapping', answerId: 'faq.a.whatIsWrapping' },
  { questionId: 'faq.q.whatIsWeth', answerId: 'faq.a.whatIsWeth' },
  { questionId: 'faq.q.whatIsWpol', answerId: 'faq.a.whatIsWpol' },
  { questionId: 'faq.q.whatIsWhype', answerId: 'faq.a.whatIsWhype' },
  { questionId: 'faq.q.supported', answer: <NetworkList /> },
  { questionId: 'faq.q.fee', answerId: 'faq.a.fee' },
  { questionId: 'faq.q.safety', answerId: 'faq.a.safety' }
];

export function WrapFaq() {
  const intl = useIntl();
  const [expanded, setExpanded] = useState<number | false>(false);

  return (
    <Box component="section" aria-labelledby="faq-heading" sx={{ width: '100%', maxWidth: 700 }}>
      <Typography id="faq-heading" component="h2" variant="overline" color="text.secondary" sx={{ mb: 1.5 }}>
        {intl.formatMessage({ id: 'faq.title' })}
      </Typography>

      {FAQ_ITEMS.map((item, idx) => (
        <Accordion
          key={idx}
          expanded={expanded === idx}
          onChange={(_e, isExpanded) => setExpanded(isExpanded ? idx : false)}
          elevation={0}
          disableGutters
          sx={{
            borderRadius: 'var(--r-card)',
            '&:first-of-type, &:last-of-type': { borderRadius: 'var(--r-card)' },
            '&:before': { display: 'none' },
            '& + .MuiAccordion-root': { mt: 1 }
          }}
        >
          <FaqHeading id={`faq-question-${idx}`} aria-controls={`faq-answer-${idx}`}>
            <AccordionSummary
              aria-controls={`faq-answer-${idx}`}
              expandIcon={<ExpandMoreIcon fontSize="small" sx={{ color: 'text.secondary' }} />}
              sx={{ minHeight: 48, gap: 1, '& .MuiAccordionSummary-content': { my: 0 } }}
            >
              <Typography component="span" variant="subtitle1">
                {intl.formatMessage({ id: item.questionId })}
              </Typography>
            </AccordionSummary>
          </FaqHeading>
          <AccordionDetails sx={{ pt: 0 }}>
            {item.answerId ? (
              <Typography color="text.secondary">
                {intl.formatMessage({ id: item.answerId })}
              </Typography>
            ) : (
              item.answer
            )}
          </AccordionDetails>
        </Accordion>
      ))}
    </Box>
  );
}
