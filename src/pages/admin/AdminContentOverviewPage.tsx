import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { 
  Layers, 
  FolderTree, 
  Sliders, 
  Image as ImageIcon, 
  Tag, 
  Plus, 
  Eye, 
  ChevronRight
} from 'lucide-react';
import { AdminLayout } from '../../components/admin/AdminLayout';
import { productService } from '../../services/productService';
import { categoryService } from '../../services/categoryService';
import { bannerService } from '../../services/bannerService';
import { mediaService } from '../../services/mediaService';

export const AdminContentOverviewPage: React.FC = () => {
  const { i18n } = useTranslation();
  const [stats, setStats] = useState({
    totalProducts: 0,
    publishedProducts: 0,
    draftProducts: 0,
    categoriesCount: 0,
    activeSlidesCount: 0,
    mediaCount: 0,
  });

  const isFrench = i18n.language.startsWith('fr');

  useEffect(() => {
    async function loadStats() {
      const [prods, cats, slides, media] = await Promise.all([
        productService.getAllProductsAdmin(),
        categoryService.getAllCategoriesAdmin(),
        bannerService.getAllSlidesAdmin(),
        mediaService.listMedia(),
      ]);

      setStats({
        totalProducts: prods.length,
        publishedProducts: prods.filter((p) => p.is_published).length,
        draftProducts: prods.filter((p) => !p.is_published).length,
        categoriesCount: cats.length,
        activeSlidesCount: slides.filter((s) => s.is_active).length,
        mediaCount: media.length,
      });
    }
    loadStats();
  }, []);

  const sections = [
    {
      title: isFrench ? 'Articles & Produits' : 'Products & Catalog',
      desc: isFrench ? 'Créez, modifiez et contrôlez les prix, stocks et variantes' : 'Manage items, pricing, inventory and bilingual attributes',
      count: `${stats.publishedProducts} ${isFrench ? 'publiés' : 'published'} • ${stats.draftProducts} drafts`,
      link: '/admin/products',
      createLink: '/admin/products/new',
      icon: Layers,
      color: 'text-orange-600 bg-orange-50',
    },
    {
      title: isFrench ? 'Images Vedettes / Bannières' : 'Hero Banners & Carousel',
      desc: isFrench ? 'Carrousel d’images vedettes en tête de boutique' : 'Control the featured hero carousel showcased at the top of your store',
      count: `${stats.activeSlidesCount} ${isFrench ? 'bannières actives' : 'active slides'}`,
      link: '/admin/content/slides',
      icon: Sliders,
      color: 'text-amber-600 bg-amber-50',
    },
    {
      title: isFrench ? 'Rayons & Catégories' : 'Categories & Taxonomy',
      desc: isFrench ? 'Organisation hiérarchique de la boutique' : 'Structure product navigation and category hierarchy',
      count: `${stats.categoriesCount} ${isFrench ? 'catégories' : 'categories'}`,
      link: '/admin/categories',
      icon: FolderTree,
      color: 'text-emerald-600 bg-emerald-50',
    },
    {
      title: isFrench ? 'Médiathèque Supabase' : 'Media Library',
      desc: isFrench ? 'Explorateur de visuels et d’images stockés' : 'Explore and upload product photos and banner assets',
      count: `${stats.mediaCount} ${isFrench ? 'fichiers hébergés' : 'assets stored'}`,
      link: '/admin/content/images',
      icon: ImageIcon,
      color: 'text-blue-600 bg-blue-50',
    },
    {
      title: isFrench ? 'Codes Promo & Réductions' : 'Promotions & Coupons',
      desc: isFrench ? 'Offres promotionnelles et réductions applicables' : 'Percentage and dollar discounts verified at checkout',
      count: 'Active campaigns',
      link: '/admin/promotions',
      icon: Tag,
      color: 'text-purple-600 bg-purple-50',
    },
  ];

  return (
    <AdminLayout
      title={isFrench ? 'Gestion de Contenu (CMS)' : 'Content Management System (CMS)'}
      subtitle={isFrench ? 'Gérez l’ensemble des contenus visuels et éditoriaux de A Côté' : 'Full editorial and visual control over all store elements'}
    >
      <div className="space-y-8">
        
        {/* Quick Highlights Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {sections.map((sec) => {
            const Icon = sec.icon;

            return (
              <div
                key={sec.link}
                className="bg-white rounded-3xl border border-slate-200 p-6 shadow-sm hover:shadow-md transition flex flex-col justify-between"
              >
                <div>
                  <div className="flex items-center justify-between mb-4">
                    <div className={`p-3 rounded-2xl ${sec.color}`}>
                      <Icon className="w-6 h-6" />
                    </div>
                    {sec.createLink && (
                      <Link
                        to={sec.createLink}
                        className="p-2 rounded-xl bg-slate-100 hover:bg-orange-50 hover:text-orange-600 text-slate-700 transition"
                        title="Add item"
                      >
                        <Plus className="w-4 h-4" />
                      </Link>
                    )}
                  </div>

                  <h3 className="text-base font-black text-slate-900 tracking-tight">
                    {sec.title}
                  </h3>
                  <p className="text-xs text-slate-500 mt-1 leading-relaxed">
                    {sec.desc}
                  </p>
                </div>

                <div className="mt-6 pt-4 border-t border-slate-100 flex items-center justify-between">
                  <span className="text-xs font-bold text-slate-400 font-mono">
                    {sec.count}
                  </span>
                  <Link
                    to={sec.link}
                    className="inline-flex items-center space-x-1 text-xs font-bold text-orange-600 hover:text-orange-700"
                  >
                    <span>{isFrench ? 'Gérer' : 'Open'}</span>
                    <ChevronRight className="w-4 h-4" />
                  </Link>
                </div>
              </div>
            );
          })}
        </div>

        {/* Live Sync Banner Notice */}
        <div className="bg-slate-900 text-white p-6 sm:p-8 rounded-3xl shadow-xl flex flex-col sm:flex-row items-center justify-between gap-6">
          <div className="space-y-1">
            <div className="inline-flex items-center space-x-2 text-xs font-bold text-orange-400 uppercase tracking-wider">
              <Eye className="w-4 h-4" />
              <span>{isFrench ? 'Synchronisation Immédiate' : 'Instant Storefront Sync'}</span>
            </div>
            <h4 className="text-lg font-black tracking-tight">
              {isFrench ? 'Toutes vos modifications sont publiées en temps réel' : 'All CMS changes reflect instantly on the public catalog'}
            </h4>
            <p className="text-xs text-slate-400 max-w-xl">
              {isFrench
                ? 'Dès qu’un article, une catégorie ou une bannière est enregistré, la boutique publique `/` met à jour ses données immédiatement sans rechargement lourd.'
                : 'As soon as an article or banner is saved, the public store catalog immediately displays the latest live inventory.'}
            </p>
          </div>

          <Link
            to="/"
            target="_blank"
            className="shrink-0 px-6 py-3.5 rounded-2xl bg-orange-600 hover:bg-orange-500 text-white font-bold text-xs shadow-md transition"
          >
            {isFrench ? 'Ouvrir la Boutique Publique' : 'Visit Live Storefront'}
          </Link>
        </div>

      </div>
    </AdminLayout>
  );
};
