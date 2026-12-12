import type {
  Article,
  ArticleListItem,
  ShortVideoListItem,
} from '@maw/content-sdk';
import {
  ExperienceBakedIn,
  ExperimentWall,
  LandingHero,
  LandingOutro,
} from '@/features/landing';
import { HomeArticles } from './HomeArticles';
import { HomeShorts } from './HomeShorts';

type HomePageProps = {
  articleList: (Article | ArticleListItem)[];
  shorts: ShortVideoListItem[];
};

export async function HomePage({ articleList, shorts }: HomePageProps) {
  return (
    <>
      <LandingHero />
      <ExperimentWall />
      <ExperienceBakedIn />
      <HomeArticles articles={articleList} />
      <HomeShorts shorts={shorts} />
      <LandingOutro />
    </>
  );
}
