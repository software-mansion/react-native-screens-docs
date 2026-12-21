import React, { PropsWithChildren } from 'react';
import clsx from 'clsx';
import styles from './styles.module.css';
import QuoteIcon from './QuoteIcon';
import { useColorMode } from '@docusaurus/theme-common';
import useBaseUrl from '@docusaurus/useBaseUrl';

interface ImageProps {
  alt: string;
  /** A path in static/, from the site's root. */
  src: string;
}
interface Props extends PropsWithChildren {
  author: string;
  company?: string;
  link: string;
  image: ImageProps;
}

const TestimonialItem = ({ author, company, image, link, children }: Props) => {
  const src = useBaseUrl(image.src);
  return (
    <a href={link} target="_blank" className={styles.testimonialItem}>
      <QuoteIcon className={styles.quoteIcon} />
      <div className={styles.testimonialAuthor}>
        <div className={styles.testimonialAuthorPhoto}>
          <img alt={image.alt} src={src} />
        </div>
        <div className={styles.testimonialAuthorInfo}>
          <h5 className={styles.testimonialAuthorName}>{author}</h5>
          <span className={styles.testimonialCompany}>{company}</span>
        </div>
      </div>
      <p className={styles.testimonialBody}>“{children}”</p>
    </a>
  );
};

export default TestimonialItem;
