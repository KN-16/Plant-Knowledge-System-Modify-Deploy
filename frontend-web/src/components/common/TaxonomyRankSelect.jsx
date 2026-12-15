import { useId } from "react";
import { Dropdown } from "react-bootstrap";
import { FaCheck, FaChevronDown } from "react-icons/fa";
import { useLocale } from "../../i18n/useLocale";
import { rankGroups, taxonomyRanks } from "./taxonomyRanks";

export default function TaxonomyRankSelect({ value, onChange }) {
  const { t } = useLocale();
  const id = useId();
  const { label, Icon } = taxonomyRanks[value];

  return (
    <Dropdown className="taxonomy-rank-picker" onSelect={onChange} focusFirstItemOnShow="keyboard">
      <Dropdown.Toggle id={id} type="button" variant="light" className="taxonomy-rank-toggle"
        aria-label={t("Cấp phân loại") + " · " + t(label)} aria-haspopup="menu">
        <Icon aria-hidden="true" />
        <span>{t(label)}</span>
        <FaChevronDown className="taxonomy-rank-caret" aria-hidden="true" />
      </Dropdown.Toggle>
      <Dropdown.Menu role="menu" aria-labelledby={id}>
        {rankGroups.map(({ heading, ranks }) => (
          <div key={heading} role="group" aria-label={t(heading)}>
            <Dropdown.Header as="div" aria-hidden="true">{t(heading)}</Dropdown.Header>
            {ranks.map(([rank, name]) => {
              const RankIcon = taxonomyRanks[rank].Icon;
              return (
                <Dropdown.Item key={rank} eventKey={rank} as="button" type="button" role="menuitemradio"
                  aria-checked={rank === value} active={rank === value}>
                  <RankIcon aria-hidden="true" />
                  <span>{t(name)}</span>
                  {rank === value && <FaCheck className="taxonomy-rank-check" aria-hidden="true" />}
                </Dropdown.Item>
              );
            })}
          </div>
        ))}
      </Dropdown.Menu>
    </Dropdown>
  );
}
