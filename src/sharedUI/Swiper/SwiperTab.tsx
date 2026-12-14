import { useLayoutEffect, useEffect, useRef, useState } from 'react';
import { Swiper, SwiperSlide } from 'swiper/react';
import { SwiperProps } from 'swiper/react';
import { Swiper as SwiperClass } from 'swiper';
import { FreeMode, Navigation, Pagination, Autoplay } from 'swiper/modules';
import 'swiper/css';
import 'swiper/css/pagination';
import 'swiper/css/navigation';

interface swiperProps {
  id?: number,
  image?: boolean,
  arrow?: boolean,
  pager?: boolean,
  slides: {
    active?: string,
    title?: string,
    sub_txt?: string,
    url?: string,
    imgUrl?: string
  }[],
  onSlideChange?: (swiper: SwiperClass) => void,
}

const SwiperSlider: React.FC<swiperProps> = ({ id, slides, arrow = false, pager, onSlideChange }) => {
  const [contentWidth, setContentWidth] = useState<number>(0);
	const swiperRef = useRef<SwiperClass | null>(null);
  const paginationRef = useRef(null);

  // pagination
  const pagination = {
    el: paginationRef.current,
    clickable: true,
    renderBullet: function (index: number, className?: string) {
      return (
        '<span class="' +
        className +
        '"><span class="sr-only">' +
        (index + 1) +
        '</span></span>'
      );
    }
  };

  useEffect(() => {
    const timer = setTimeout(() => {
      swiperRef.current?.update();
    }, 50);

    const handleResize = () => {
      if (swiperRef.current) {
        const contWidth = document.querySelector(`.container`);
        setContentWidth(contWidth?.clientWidth || 0);
        swiperRef.current?.update();
      }
    };

    handleResize();

    window.addEventListener('resize', handleResize);
    return () => {
      window.removeEventListener('resize', handleResize);
      clearTimeout(timer);
    }
  }, [contentWidth]);

  // active slide
	useLayoutEffect(() => {
		const activeSlide = () => {
			const swiperWrap = document.querySelector(`.swipers-${id}`);
			if (swiperWrap) {
				const slides = swiperWrap.querySelectorAll('.swiper-slide a');
				slides.forEach((slide, index) => {
					if (slide.classList.contains('active')) {
						swiperRef.current?.slideTo(index, 100, false)
					}
				});
			}
		}
		activeSlide();
	}, []);

  const multiOnSlideChange = (swiper: SwiperClass) => {
    if(onSlideChange){
      onSlideChange(swiper);
    }
  }

  const swiperOption: SwiperProps = {
    freeMode: true,
    autoplay: false, // { delay: 2500 }
    loop: false,
    spaceBetween: 0,
    slidesPerView: 'auto',
    className: 'visible !important',
    watchOverflow: true,
    navigation : {
      nextEl: `.swiper-${id}-next`,
      prevEl: `.swiper-${id}-prev`,
    },
    pagination: pagination, // {{type: 'fraction', clickable: true }}
    onSwiper: (swiper: SwiperClass) => {
      swiperRef.current = swiper;
    },
    onActiveIndexChange: (swiper: SwiperClass) => {
      //console.log(swiper)
    },
    onBeforeInit: (swiper: SwiperClass) => {
      //console.log(swiper)
    },
    onSlideChange: multiOnSlideChange,
    onResize: (swiper: SwiperClass) => {
      swiper.update()
    },
  }

  return (
    <>
      <div className={`swipers-${id} px-6 md:px-0 border-b border-gray-300 relative `}>
        <Swiper
          modules={[FreeMode, Navigation, Pagination, Autoplay]}
          {...swiperOption}
        >
          {slides.map((slide, index) => (
            <SwiperSlide
              key={index}
              style={{width: 'auto'}}
              className="pr-8 last:pr-0 flex justify-center items-center w-auto "
            >
              <a
                href={slide.url}
                className={`${slide.active} block py-3 md:px-5 lg:px-10 xl:px-[2.9rem] lg:py-4 text-md md:text-lg ${
                  slide.active
                    ? 'text-blue-700 border-b-[0.313rem] border-blue-700 font-bold'
                    : ''
                }`}
              >
                <>
                  <p className="">{slide.title}</p>
                </>
              </a>
            </SwiperSlide>
          ))}
        </Swiper>

        <div className={`controller`}>
          <button
            className={`swiper-${id}-prev absolute y_center left-4 z-10 bg-white rounded-full  ${arrow ? '' : 'hidden'}`}
          >
            <img src="icons/arrow_on.svg" className="rotate-180 w-7 md:w-8 lg:w-10" alt="" />
          </button>
          <div className={` ${pager ? '' : 'hidden'}`}>
            <div ref={paginationRef} className={`swiper-pagination`}></div>
          </div>
          <button
            className={`swiper-${id}-next absolute y_center right-4 z-10 bg-white rounded-full ${arrow ? '' : 'hidden'}`}
          >
            <img src="icons/arrow_on.svg" className="w-7 md:w-8 lg:w-10" alt="" />
          </button>
        </div>
      </div>
    </>
  );
};

export default SwiperSlider;