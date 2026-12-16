import type { Meta, StoryObj } from '@storybook/react';
import { useEffect, useState } from 'react';

import { Card, CardContent } from './Card';
import {
  Carousel,
  type CarouselApi,
  CarouselContent,
  CarouselItem,
  CarouselNext,
  CarouselPrevious,
} from './Carousel';
import { CarouselDotIndicator, PeekCarousel } from './PeekCarousel';

const meta = {
  title: 'Organisms/PeekCarousel',
  component: PeekCarousel,
  tags: ['autodocs'],
  parameters: {
    docs: {
      description: {
        component:
          'Centered, looping peek carousel built on `Carousel` with partially visible neighboring cards. `labelTemplate` replaces the `{index}` token for each slide label. A `CarouselDotIndicator` is also exported for dot navigation.',
      },
    },
  },
} satisfies Meta<typeof PeekCarousel>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {
  args: {
    labelTemplate: 'Card {index}',
  },
  render: (args) => (
    <div className="px-14 py-4">
      <PeekCarousel {...args} />
    </div>
  ),
};

const slideIndexes = [1, 2, 3, 4, 5];

function DotIndicatorPeekCarousel() {
  const [api, setApi] = useState<CarouselApi>();
  const [current, setCurrent] = useState(0);
  const [count, setCount] = useState(0);

  useEffect(() => {
    if (!api) return;
    const onSelect = () => setCurrent(api.selectedScrollSnap());
    setCount(api.scrollSnapList().length);
    setCurrent(api.selectedScrollSnap());
    api.on('select', onSelect);
    return () => {
      api.off('select', onSelect);
    };
  }, [api]);

  return (
    <div className="px-14 py-4">
      <Carousel
        opts={{ align: 'center', loop: true }}
        setApi={setApi}
        className="w-full"
      >
        <CarouselContent className="-ml-4" fade>
          {slideIndexes.map((i) => (
            <CarouselItem
              key={i}
              className="basis-[70%] pl-4 md:basis-[50%] lg:basis-[40%]"
            >
              <Card>
                <CardContent className="flex h-40 items-center justify-center">
                  Card {i}
                </CardContent>
              </Card>
            </CarouselItem>
          ))}
        </CarouselContent>
        <CarouselPrevious />
        <CarouselNext />
      </Carousel>
      <CarouselDotIndicator
        api={api}
        current={current}
        count={count}
        className="mt-4"
      />
    </div>
  );
}

export const WithDotIndicator: Story = {
  args: {
    labelTemplate: 'Card {index}',
  },
  render: () => <DotIndicatorPeekCarousel />,
};
