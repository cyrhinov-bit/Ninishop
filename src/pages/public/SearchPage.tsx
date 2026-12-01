import React, { useState } from 'react';
import { useSearchParams, Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Search, ArrowLeft, Loader2 } from 'lucide-react';
import { ProductGrid } from '../../components/catalog/ProductGrid';
import { useProducts } from '../../hooks/useProducts';

export const SearchPage: React.FC = () => {
  const [searchParams, setSearchParams] = useSearchParams();
  const { i18n } = useTranslation();
  const { products, loading } = useProducts(true);

  const query = searchParams.get('q') || '';
  const [inputValue, setInputValue] = useState(query);
  const isFrench = i18n.language.startsWith('fr');

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setSearchParams(inputValue.trim() ? { q: inputValue.trim() } : {});
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 w-full flex-1">
      {/* Back button */}
      <div className="mb-4">
        <Link
          to="/"
          className="inline-flex items-center space-x-2 text-xs font-bold text-slate-500 hover:text-orange-600 transition"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>{isFrench ? 'Retour à la boutique' : 'Back to shop'}</span>
        </Link>
      </div>

      {/* Search Input Bar */}
      <div className="bg-white rounded-2xl border border-slate-200 p-6 mb-8 shadow-sm">
        <form onSubmit={handleSearchSubmit} className="relative flex items-center">
          <Search className="w-5 h-5 text-slate-400 absolute left-4 pointer-events-none" />
          <input
            type="text"
            value={inputValue}
            onChange={(e) => setInputValue(e.target.value)}
            placeholder={isFrench ? 'Rechercher un vêtement, sac, accessoire...' : 'Search for apparel, bags, footwear...'}
            className="w-full pl-12 pr-28 py-3 rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-orange-500 text-sm font-medium"
          />
          <button
            type="submit"
            className="absolute right-2 px-4 py-2 bg-orange-600 hover:bg-orange-700 text-white rounded-lg text-xs font-bold transition"
          >
            {isFrench ? 'Chercher' : 'Search'}
          </button>
        </form>

        {query && (
          <div className="mt-4 text-xs font-medium text-slate-500">
            {isFrench ? 'Résultats pour :' : 'Search results for:'}{' '}
            <span className="font-bold text-slate-900">"{query}"</span>
          </div>
        )}
      </div>

      {/* Results */}
      {loading ? (
        <div className="py-20 text-center flex flex-col items-center justify-center space-y-3">
          <Loader2 className="w-8 h-8 animate-spin text-orange-600" />
          <p className="text-xs font-bold uppercase tracking-wider text-slate-500">
            {isFrench ? 'Chargement des produits...' : 'Loading products...'}
          </p>
        </div>
      ) : (
        <ProductGrid products={products} searchFilter={query} />
      )}
    </div>
  );
};
